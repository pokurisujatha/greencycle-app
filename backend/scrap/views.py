from decimal import Decimal, InvalidOperation
from datetime import timedelta
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, NotFound, ValidationError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User, Material, Pickup, PickupItem
from .serializers import (
    RegisterSerializer,
    UserProfileSerializer,
    MaterialSerializer,
    CollectorMaterialSerializer,
    PickupSerializer,
    PickupItemSerializer,
    compute_earnings_and_accuracy,
)
from .filters import MaterialFilter
from .permissions import IsCollector


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response({'message': 'Account created!'}, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response(status=status.HTTP_205_RESET_CONTENT)


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data)


class MaterialListView(generics.ListAPIView):
    serializer_class = MaterialSerializer
    permission_classes = [permissions.AllowAny]
    filterset_class = MaterialFilter
    search_fields = ['name', 'accepted_items']
    ordering_fields = ['rate_per_kg', 'rating', 'name', 'id']
    ordering = ['id']

    def get_queryset(self):
        # If visitor explicitly requests is_hazardous=true without auth, return 401
        haz_param = self.request.query_params.get('is_hazardous', '').lower()
        if haz_param in ('true', '1') and not self.request.user.is_authenticated:
            raise PermissionDenied()

        qs = Material.objects.all()
        if not self.request.user.is_authenticated:
            qs = qs.filter(is_hazardous=False)
        return qs

    def handle_exception(self, exc):
        if isinstance(exc, PermissionDenied) and not self.request.user.is_authenticated:
            return Response(
                {'detail': 'Authentication credentials were not provided.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return super().handle_exception(exc)


class MaterialDetailView(generics.RetrieveAPIView):
    serializer_class = MaterialSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = Material.objects.all()
        # Same queryset rule: unauthenticated visitors get 404 on hazardous IDs so IDs don't leak
        if not self.request.user.is_authenticated:
            qs = qs.filter(is_hazardous=False)
        return qs


class MaterialTypesView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        # Return plain sorted list of material types including Glass (even when empty)
        types = sorted([choice[0] for choice in Material.MATERIAL_TYPE_CHOICES])
        return Response(types)


class PickupListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        pickups = Pickup.objects.filter(household=request.user).prefetch_related('items')
        serializer = PickupSerializer(pickups, many=True)
        return Response(serializer.data)

    def post(self, request):
        user = request.user
        scheduled_for = request.data.get('scheduled_for')
        slot = request.data.get('slot', 'morning')
        items_data = request.data.get('items')

        errors = {}
        if not scheduled_for:
            errors['scheduled_for'] = ['Date is required.']
        if slot not in ('morning', 'afternoon', 'evening'):
            errors['slot'] = ['Choose morning, afternoon, or evening.']

        if not items_data or not isinstance(items_data, list) or len(items_data) == 0:
            errors['items'] = ['Add at least one material line to schedule a pickup.']
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        if len(items_data) > 5:
            errors['items'] = ['You can include at most 5 lines per pickup.']
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        # Check 409 conflict: existing active pickup on the same day for this household
        conflict = Pickup.objects.filter(
            household=user,
            scheduled_for=scheduled_for,
        ).exclude(status=Pickup.STATUS_CANCELLED).exists()
        if conflict:
            return Response(
                {'detail': 'You already have a pickup scheduled for this date. Pick another day.'},
                status=status.HTTP_409_CONFLICT,
            )

        line_errors = []
        has_line_error = False
        parsed_lines = []
        total_weight = Decimal('0.00')
        has_hazardous = False

        for idx, raw_line in enumerate(items_data):
            l_err = {}
            mat_id = raw_line.get('material')
            est_raw = raw_line.get('estimated_weight_kg')

            material = Material.objects.filter(id=mat_id).first()
            if not material:
                l_err['material'] = 'Select a valid material.'

            est_weight = None
            try:
                est_weight = Decimal(str(est_raw)).quantize(Decimal('0.01'))
                if est_weight <= Decimal('0.00'):
                    l_err['estimated_weight_kg'] = 'Estimated weight must be greater than 0 kg.'
            except (InvalidOperation, TypeError, ValueError):
                l_err['estimated_weight_kg'] = 'Enter a valid weight in kg.'

            if l_err:
                has_line_error = True
                line_errors.append(l_err)
            else:
                line_errors.append({})
                if material.is_hazardous:
                    has_hazardous = True
                total_weight += est_weight
                parsed_lines.append((material, est_weight))

        if has_line_error:
            return Response({'items': line_errors}, status=status.HTTP_400_BAD_REQUEST)

        # Hazardous verification check (403)
        if has_hazardous and not user.is_address_verified:
            return Response(
                {'detail': 'Hazardous materials need a verified address.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Minimum 3 kg total weight check (400)
        if total_weight < Decimal('3.00'):
            return Response(
                {'items': ['Total estimated weight must be at least 3.00 kg.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Assign collector (default Ravi / first collector, or material's collector)
        collector = parsed_lines[0][0].collector or User.objects.filter(user_type='collector').first()
        if not collector:
            return Response({'detail': 'No collector available.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            pickup = Pickup.objects.create(
                household=user,
                collector=collector,
                status=Pickup.STATUS_SCHEDULED,
                scheduled_for=scheduled_for,
                slot=slot,
                address=user.address or 'Registered Doorstep Address',
            )
            for material, est_weight in parsed_lines:
                # Server freezes rate_per_kg and material_name from card; ignores any rate sent by client
                frozen_rate = material.rate_per_kg
                est_credit = (frozen_rate * est_weight).quantize(Decimal('0.01'))
                PickupItem.objects.create(
                    pickup=pickup,
                    material=material,
                    material_name=material.name,
                    material_type=material.material_type,
                    rate_per_kg=frozen_rate,
                    estimated_weight_kg=est_weight,
                    estimated_credit=est_credit,
                )

        serializer = PickupSerializer(pickup)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class PickupDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        pickup = Pickup.objects.filter(id=pk, household=request.user).prefetch_related('items').first()
        if not pickup:
            raise NotFound('Pickup not found.')
        serializer = PickupSerializer(pickup)
        return Response(serializer.data)


class PickupItemsListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        pickup = Pickup.objects.filter(id=pk).first()
        if not pickup:
            raise NotFound('Pickup not found.')
        if pickup.household != request.user and pickup.collector != request.user:
            raise NotFound('Pickup not found.')
        serializer = PickupItemSerializer(pickup.items.all(), many=True)
        return Response(serializer.data)


class PickupCancelView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        pickup = Pickup.objects.filter(id=pk, household=request.user).first()
        if not pickup:
            raise NotFound('Pickup not found.')
        if pickup.status != Pickup.STATUS_SCHEDULED:
            return Response(
                {'detail': f'Cannot cancel a pickup that is already {pickup.status}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        pickup.status = Pickup.STATUS_CANCELLED
        pickup.save(update_fields=['status'])
        return Response(PickupSerializer(pickup).data)


class HouseholdEarningsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        stats = compute_earnings_and_accuracy(request.user)
        recent = Pickup.objects.filter(household=request.user).prefetch_related('items')[:10]
        return Response({
            **stats,
            'recent_pickups': PickupSerializer(recent, many=True).data,
        })


# ==================== COLLECTOR ENDPOINTS ====================

class CollectorRoundView(APIView):
    permission_classes = [IsCollector]

    def get(self, request):
        pickups = Pickup.objects.filter(collector=request.user).prefetch_related('items')
        serializer = PickupSerializer(pickups, many=True)
        return Response(serializer.data)


class CollectorPickupDetailView(APIView):
    permission_classes = [IsCollector]

    def get(self, request, pk):
        pickup = Pickup.objects.filter(id=pk, collector=request.user).prefetch_related('items').first()
        if not pickup:
            raise NotFound('Pickup not found on your round.')
        return Response(PickupSerializer(pickup).data)


class CollectorStatusUpdateView(APIView):
    permission_classes = [IsCollector]

    def patch(self, request, pk):
        pickup = Pickup.objects.filter(id=pk).first()
        if not pickup:
            raise NotFound('Pickup not found.')
        if pickup.collector != request.user:
            return Response(
                {'detail': 'You cannot modify a pickup on another collector’s round.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        new_status = request.data.get('status')
        if new_status == Pickup.STATUS_WEIGHED:
            return Response(
                {'detail': 'Weights are entered at /weigh/.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()

        if new_status == Pickup.STATUS_COLLECTED:
            if pickup.status != Pickup.STATUS_SCHEDULED:
                return Response(
                    {'detail': 'Only scheduled pickups can be marked collected.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            pickup.status = Pickup.STATUS_COLLECTED
            pickup.collected_at = now
            pickup.save(update_fields=['status', 'collected_at'])

        elif new_status == Pickup.STATUS_MISSED:
            if pickup.status != Pickup.STATUS_SCHEDULED:
                return Response(
                    {'detail': 'Only scheduled pickups can be marked missed.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            reason = str(request.data.get('missed_reason', '')).strip()
            if not reason:
                return Response(
                    {'missed_reason': ['A reason is required when marking a pickup missed.']},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            pickup.status = Pickup.STATUS_MISSED
            pickup.missed_reason = reason
            pickup.save(update_fields=['status', 'missed_reason'])

        elif new_status == Pickup.STATUS_CREDITED:
            if pickup.status != Pickup.STATUS_WEIGHED:
                return Response(
                    {'detail': 'Only weighed pickups can be marked credited.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            pickup.status = Pickup.STATUS_CREDITED
            pickup.credited_at = now
            pickup.save(update_fields=['status', 'credited_at'])

        else:
            return Response(
                {'detail': f'Invalid status transition to "{new_status}".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(PickupSerializer(pickup).data)


class CollectorWeighView(APIView):
    permission_classes = [IsCollector]

    def patch(self, request, pk):
        pickup = Pickup.objects.filter(id=pk).first()
        if not pickup:
            raise NotFound('Pickup not found.')
        if pickup.collector != request.user:
            return Response(
                {'detail': 'You cannot weigh a pickup on another collector’s round.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        if pickup.status not in (Pickup.STATUS_COLLECTED, Pickup.STATUS_WEIGHED):
            return Response(
                {'detail': 'Pickup must be marked collected before weighing.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        items_payload = request.data.get('items')
        if not items_payload or not isinstance(items_payload, list):
            return Response(
                {'items': ['Provide weights for pickup lines.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        existing_items = {item.id: item for item in pickup.items.all()}
        updates = []

        for entry in items_payload:
            line_id = entry.get('id')
            if line_id is None or line_id not in existing_items:
                return Response(
                    {'detail': f'Invalid line id "{line_id}". Weigh requires the pickup line id, not material id.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raw_actual = entry.get('actual_weight_kg')
            if raw_actual is None or str(raw_actual).strip() == '':
                return Response(
                    {'detail': f'Actual weight is required for line #{line_id}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                actual_wt = Decimal(str(raw_actual)).quantize(Decimal('0.01'))
                if actual_wt < Decimal('0.00'):
                    return Response(
                        {'detail': 'Actual weight cannot be negative.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            except (InvalidOperation, TypeError, ValueError):
                return Response(
                    {'detail': f'Invalid weight value for line #{line_id}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            updates.append((existing_items[line_id], actual_wt))

        if len(updates) != len(existing_items):
            return Response(
                {'detail': 'All lines on this pickup must be weighed together.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        with transaction.atomic():
            for line_obj, actual_wt in updates:
                line_obj.actual_weight_kg = actual_wt
                line_obj.actual_credit = (line_obj.rate_per_kg * actual_wt).quantize(Decimal('0.01'))
                line_obj.save(update_fields=['actual_weight_kg', 'actual_credit'])

            pickup.status = Pickup.STATUS_WEIGHED
            pickup.weighed_at = now
            pickup.save(update_fields=['status', 'weighed_at'])

        pickup.refresh_from_db()
        return Response(PickupSerializer(pickup).data)


class CollectorMaterialListCreateView(generics.ListCreateAPIView):
    serializer_class = CollectorMaterialSerializer
    permission_classes = [IsCollector]
    pagination_class = None

    def get_queryset(self):
        return Material.objects.filter(collector=self.request.user).order_by('id')

    def perform_create(self, serializer):
        serializer.save(collector=self.request.user)


class CollectorMaterialDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CollectorMaterialSerializer
    permission_classes = [IsCollector]

    def get_queryset(self):
        return Material.objects.filter(collector=self.request.user)


class CollectorDashboardView(APIView):
    permission_classes = [IsCollector]

    def get(self, request):
        collector = request.user
        pickups = Pickup.objects.filter(collector=collector)
        items = PickupItem.objects.filter(pickup__collector=collector)
        weighed_items = items.filter(actual_weight_kg__isnull=False)

        total_pickups = pickups.count()
        scheduled_count = pickups.filter(status=Pickup.STATUS_SCHEDULED).count()
        collected_count = pickups.filter(status=Pickup.STATUS_COLLECTED).count()
        weighed_count = pickups.filter(status=Pickup.STATUS_WEIGHED).count()
        credited_count = pickups.filter(status=Pickup.STATUS_CREDITED).count()
        missed_count = pickups.filter(status=Pickup.STATUS_MISSED).count()
        cancelled_count = pickups.filter(status=Pickup.STATUS_CANCELLED).count()

        total_kilos_weighed = sum(
            (i.actual_weight_kg for i in weighed_items),
            Decimal('0.00'),
        ).quantize(Decimal('0.01'))

        total_credited_amount = sum(
            (i.actual_credit for i in items.filter(pickup__status=Pickup.STATUS_CREDITED, actual_credit__isnull=False)),
            Decimal('0.00'),
        ).quantize(Decimal('0.01'))

        pending_payout_amount = sum(
            (i.actual_credit for i in items.filter(pickup__status=Pickup.STATUS_WEIGHED, actual_credit__isnull=False)),
            Decimal('0.00'),
        ).quantize(Decimal('0.01'))

        active_materials_count = Material.objects.filter(collector=collector).count()
        households_served = pickups.values('household').distinct().count()

        # Accuracy across collector's weighed lines (guarded against division by zero)
        total_est = sum((i.estimated_weight_kg for i in weighed_items), Decimal('0.00'))
        total_act = sum((i.actual_weight_kg for i in weighed_items), Decimal('0.00'))
        if total_est > Decimal('0.00'):
            accuracy_pct = ((total_act / total_est) * Decimal('100')).quantize(Decimal('0.01'))
        else:
            accuracy_pct = Decimal('0.00')

        w_count = weighed_items.count()
        if w_count > 0:
            abs_sum = sum(
                (abs(i.actual_weight_kg - i.estimated_weight_kg) for i in weighed_items),
                Decimal('0.00'),
            )
            avg_abs_diff = (abs_sum / Decimal(w_count)).quantize(Decimal('0.01'))
        else:
            avg_abs_diff = Decimal('0.00')

        # Always 7 bars (last 7 days including today)
        today = timezone.localdate()
        daily_kilos = []
        for offset in range(6, -1, -1):
            day = today - timedelta(days=offset)
            day_items = weighed_items.filter(pickup__scheduled_for=day)
            day_kg = sum((i.actual_weight_kg for i in day_items), Decimal('0.00')).quantize(Decimal('0.01'))
            daily_kilos.append({
                'date': day.isoformat(),
                'label': day.strftime('%a %d'),
                'kilos': f"{day_kg:.2f}",
            })

        # Kilos by material type (only types with > 0 weighed kilos; Glass is absent when nothing weighed)
        kilos_by_material = []
        for m_type, _ in Material.MATERIAL_TYPE_CHOICES:
            type_items = weighed_items.filter(material_type=m_type)
            t_kg = sum((i.actual_weight_kg for i in type_items), Decimal('0.00')).quantize(Decimal('0.01'))
            if t_kg > Decimal('0.00'):
                kilos_by_material.append({
                    'material_type': m_type,
                    'kilos': f"{t_kg:.2f}",
                })

        status_breakdown = [
            {'status': 'scheduled', 'count': scheduled_count},
            {'status': 'collected', 'count': collected_count},
            {'status': 'weighed', 'count': weighed_count},
            {'status': 'credited', 'count': credited_count},
            {'status': 'missed', 'count': missed_count},
            {'status': 'cancelled', 'count': cancelled_count},
        ]

        return Response({
            'tiles': {
                'total_pickups': total_pickups,
                'scheduled_pickups': scheduled_count,
                'collected_pickups': collected_count,
                'weighed_pickups': weighed_count,
                'credited_pickups': credited_count,
                'missed_pickups': missed_count,
                'total_kilos_weighed': f"{total_kilos_weighed:.2f}",
                'total_credited_amount': f"{total_credited_amount:.2f}",
                'pending_payout_amount': f"{pending_payout_amount:.2f}",
                'active_materials': active_materials_count,
                'households_served': households_served,
            },
            'estimate_accuracy_percent': f"{accuracy_pct:.2f}",
            'avg_abs_difference_kg': f"{avg_abs_diff:.2f}",
            'daily_kilos': daily_kilos,
            'status_breakdown': status_breakdown,
            'kilos_by_material': kilos_by_material,
        })
