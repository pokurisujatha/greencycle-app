from decimal import Decimal
from rest_framework import serializers
from .models import User, Material, Pickup, PickupItem


def compute_earnings_and_accuracy(user):
    credited_items = PickupItem.objects.filter(
        pickup__household=user,
        pickup__status=Pickup.STATUS_CREDITED,
        actual_credit__isnull=False,
    )
    pending_items = PickupItem.objects.filter(
        pickup__household=user,
        pickup__status=Pickup.STATUS_WEIGHED,
        actual_credit__isnull=False,
    )
    weighed_items = PickupItem.objects.filter(
        pickup__household=user,
        actual_weight_kg__isnull=False,
    )

    credit_balance = sum((item.actual_credit for item in credited_items), Decimal('0.00')).quantize(Decimal('0.01'))
    pending_credit = sum((item.actual_credit for item in pending_items), Decimal('0.00')).quantize(Decimal('0.01'))

    total_est = sum((item.estimated_weight_kg for item in weighed_items), Decimal('0.00'))
    total_act = sum((item.actual_weight_kg for item in weighed_items), Decimal('0.00'))

    if total_est > Decimal('0.00'):
        accuracy_pct = ((total_act / total_est) * Decimal('100')).quantize(Decimal('0.01'))
    else:
        accuracy_pct = Decimal('0.00')

    count = weighed_items.count()
    if count > 0:
        total_abs_diff = sum(
            (abs(item.actual_weight_kg - item.estimated_weight_kg) for item in weighed_items),
            Decimal('0.00'),
        )
        avg_abs_diff = (total_abs_diff / Decimal(count)).quantize(Decimal('0.01'))
    else:
        avg_abs_diff = Decimal('0.00')

    return {
        'credit_balance': f"{credit_balance:.2f}",
        'pending_credit': f"{pending_credit:.2f}",
        'estimate_accuracy_percent': f"{accuracy_pct:.2f}",
        'avg_abs_difference_kg': f"{avg_abs_diff:.2f}",
    }


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=4)

    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'user_type', 'address', 'yard_name')

    def create(self, validated_data):
        # Never trust is_address_verified from registration payload
        validated_data.pop('is_address_verified', None)
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    credit_balance = serializers.SerializerMethodField()
    pending_credit = serializers.SerializerMethodField()
    estimate_accuracy_percent = serializers.SerializerMethodField()
    avg_abs_difference_kg = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'email',
            'user_type',
            'address',
            'yard_name',
            'is_address_verified',
            'credit_balance',
            'pending_credit',
            'estimate_accuracy_percent',
            'avg_abs_difference_kg',
        )

    def get_credit_balance(self, obj):
        return compute_earnings_and_accuracy(obj)['credit_balance']

    def get_pending_credit(self, obj):
        return compute_earnings_and_accuracy(obj)['pending_credit']

    def get_estimate_accuracy_percent(self, obj):
        return compute_earnings_and_accuracy(obj)['estimate_accuracy_percent']

    def get_avg_abs_difference_kg(self, obj):
        return compute_earnings_and_accuracy(obj)['avg_abs_difference_kg']


class MaterialSerializer(serializers.ModelSerializer):
    # Public rate card uses camelCase imageUrl on purpose
    imageUrl = serializers.URLField(source='image_url', required=False, allow_blank=True)

    class Meta:
        model = Material
        fields = (
            'id',
            'name',
            'material_type',
            'grade',
            'accepted_items',
            'imageUrl',
            'rate_per_kg',
            'rating',
            'is_hazardous',
            'handling_note',
        )


class CollectorMaterialSerializer(serializers.ModelSerializer):
    # Collector rate card uses snake_case image_url on purpose
    image_url = serializers.URLField(required=False, allow_blank=True)
    open_lines_count = serializers.SerializerMethodField()
    kilos_collected = serializers.SerializerMethodField()

    class Meta:
        model = Material
        fields = (
            'id',
            'name',
            'material_type',
            'grade',
            'accepted_items',
            'image_url',
            'rate_per_kg',
            'rating',
            'is_hazardous',
            'handling_note',
            'open_lines_count',
            'kilos_collected',
        )

    def validate_rate_per_kg(self, value):
        if value <= Decimal('0.00'):
            raise serializers.ValidationError('Rate per kg must be greater than 0.')
        return value

    def validate(self, attrs):
        is_haz = attrs.get('is_hazardous', getattr(self.instance, 'is_hazardous', False))
        note = attrs.get('handling_note', getattr(self.instance, 'handling_note', ''))
        if is_haz and not str(note).strip():
            raise serializers.ValidationError({'handling_note': 'Handling note is required for hazardous materials.'})
        return attrs

    def get_open_lines_count(self, obj):
        return PickupItem.objects.filter(
            material=obj,
            pickup__status__in=[Pickup.STATUS_SCHEDULED, Pickup.STATUS_COLLECTED],
        ).count()

    def get_kilos_collected(self, obj):
        weighed = PickupItem.objects.filter(
            material=obj,
            actual_weight_kg__isnull=False,
        )
        total = sum((i.actual_weight_kg for i in weighed), Decimal('0.00')).quantize(Decimal('0.01'))
        return f"{total:.2f}"


class PickupItemSerializer(serializers.ModelSerializer):
    weight_difference_kg = serializers.ReadOnlyField()

    class Meta:
        model = PickupItem
        fields = (
            'id',
            'pickup',
            'material',
            'material_name',
            'material_type',
            'rate_per_kg',
            'estimated_weight_kg',
            'actual_weight_kg',
            'estimated_credit',
            'actual_credit',
            'weight_difference_kg',
        )


class PickupSerializer(serializers.ModelSerializer):
    items = PickupItemSerializer(many=True, read_only=True)
    household_username = serializers.CharField(source='household.username', read_only=True)
    collector_name = serializers.CharField(source='collector.yard_name', read_only=True)
    total_estimated_weight_kg = serializers.SerializerMethodField()
    total_actual_weight_kg = serializers.SerializerMethodField()
    total_estimated_credit = serializers.SerializerMethodField()
    total_actual_credit = serializers.SerializerMethodField()

    class Meta:
        model = Pickup
        fields = (
            'id',
            'household',
            'household_username',
            'collector',
            'collector_name',
            'status',
            'scheduled_for',
            'slot',
            'address',
            'missed_reason',
            'collected_at',
            'weighed_at',
            'credited_at',
            'items',
            'total_estimated_weight_kg',
            'total_actual_weight_kg',
            'total_estimated_credit',
            'total_actual_credit',
        )

    def get_total_estimated_weight_kg(self, obj):
        total = sum((i.estimated_weight_kg for i in obj.items.all()), Decimal('0.00')).quantize(Decimal('0.01'))
        return f"{total:.2f}"

    def get_total_actual_weight_kg(self, obj):
        weighed = [i.actual_weight_kg for i in obj.items.all() if i.actual_weight_kg is not None]
        if not weighed:
            return None
        total = sum(weighed, Decimal('0.00')).quantize(Decimal('0.01'))
        return f"{total:.2f}"

    def get_total_estimated_credit(self, obj):
        total = sum((i.estimated_credit for i in obj.items.all()), Decimal('0.00')).quantize(Decimal('0.01'))
        return f"{total:.2f}"

    def get_total_actual_credit(self, obj):
        weighed = [i.actual_credit for i in obj.items.all() if i.actual_credit is not None]
        if not weighed:
            return None
        total = sum(weighed, Decimal('0.00')).quantize(Decimal('0.01'))
        return f"{total:.2f}"
