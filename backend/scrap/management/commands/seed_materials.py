from decimal import Decimal
from datetime import timedelta, datetime, time
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from scrap.models import User, Material, Pickup, PickupItem


MATERIALS_CATALOG = [
    # 1..14: Paper (14 items)
    (1, "White Office Paper", "Paper", "A", "A4 printer sheets, clean office documents, envelopes without windows", "20.00", 4.7, False, ""),
    (2, "Newspapers", "Paper", "A", "newspapers, magazines, notebooks without covers", "14.00", 4.6, False, ""),
    (3, "Corrugated Cardboard", "Paper", "A", "shipping cartons, brown delivery boxes, clean packaging", "8.00", 4.5, False, ""),
    (4, "Books & Textbooks", "Paper", "A", "school textbooks, novels, spiral notebooks", "12.00", 4.6, False, ""),
    (5, "Kraft Paper Bags", "Paper", "A", "brown grocery bags, kraft wrapping rolls", "11.00", 4.3, False, ""),
    (6, "Magazines & Glossy Print", "Paper", "B", "glossy catalogues, brochures, weekly magazines", "10.00", 4.2, False, ""),
    (7, "Carton Board & Cereal Boxes", "Paper", "B", "duplex board, dry food boxes, tissue boxes", "7.50", 4.1, False, ""),
    (8, "Shredded Office Paper", "Paper", "B", "cross-cut shredded documents bagged cleanly", "9.00", 4.0, False, ""),
    (9, "Paper Egg Trays", "Paper", "C", "molded pulp egg cartons, cup carriers", "5.50", 3.9, False, ""),
    (10, "Mixed Household Paper", "Paper", "C", "flyers, receipts, mixed rough paper", "6.50", 4.0, False, ""),
    (11, "Notebook & Exam Sheets", "Paper", "A", "ruled exercise books, loose exam sheets", "13.00", 4.5, False, ""),
    (12, "Invitation & Greeting Cards", "Paper", "B", "uncoated cardstock, wedding cards without foil", "8.50", 4.1, False, ""),
    (13, "Paper Tubes & Cores", "Paper", "C", "foil roll cores, tape cores, poster tubes", "6.00", 3.8, False, ""),
    (14, "Old Calendars & Posters", "Paper", "B", "wall calendars, paper posters without lamination", "9.50", 4.2, False, ""),

    # 15..27: Plastic (13 items; #21 and #25 are hazardous)
    (15, "HDPE Milk & Detergent Jugs", "Plastic", "A", "rinsed milk cans, shampoo bottles, detergent containers", "28.00", 4.7, False, ""),
    (16, "PET Water & Soda Bottles", "Plastic", "A", "clear drinking water bottles, soft drink PET bottles", "22.00", 4.8, False, ""),
    (17, "Rigid PP Food Containers", "Plastic", "A", "clean takeaway tubs, yogurt cups, microwave boxes", "19.00", 4.4, False, ""),
    (18, "LDPE Clear Shrink Wrap", "Plastic", "B", "clean appliance wrap, dry bubble wrap, clear polybags", "16.00", 4.2, False, ""),
    (19, "PVC Pipes & Fittings", "Plastic", "B", "plumbing offcuts, rigid PVC conduit pipes", "15.00", 4.3, False, ""),
    (20, "Plastic Buckets & Tubs", "Plastic", "B", "broken household buckets, crates, plastic stools", "21.00", 4.5, False, ""),
    (21, "Medicine Blister Packs", "Plastic", "C", "empty tablet strips, expired foil-plastic blister packs", "12.00", 4.1, True, "Keep dry in a sealed pouch; separate from food plastics."),
    (22, "Acrylic & Polycarbonate Sheets", "Plastic", "A", "clear perspex offcuts, rigid polycarbonate panels", "30.00", 4.6, False, ""),
    (23, "Colored PET Jars", "Plastic", "B", "amber or green PET bottles, spice jars", "18.00", 4.2, False, ""),
    (24, "Nylon Strapping & Rope", "Plastic", "C", "woven packing straps, clean synthetic rope", "13.50", 4.0, False, ""),
    (25, "Pesticide Containers", "Plastic", "C", "triple-rinsed garden spray bottles, agrochemical jugs", "10.00", 4.0, True, "Caps tightly sealed; never mix with household recyclables."),
    (26, "ABS Computer Casings", "Plastic", "B", "keyboard shells, printer outer plastic covers", "24.00", 4.4, False, ""),
    (27, "Mixed Rigid Household Plastic", "Plastic", "C", "toys without batteries, hangers, mixed bins", "14.00", 4.1, False, ""),

    # 28..39: Metal (12 items; #33 is hazardous)
    (28, "Stripped Copper Wire", "Metal", "A", "bare bright copper conductors, clean winding wire", "410.00", 4.9, False, ""),
    (29, "Heavy Brass Fittings", "Metal", "A", "brass taps, valves, hardware fittings", "310.00", 4.8, False, ""),
    (30, "Aluminium Beverage Cans", "Metal", "A", "crushed soda cans, clean aluminium tins", "105.00", 4.7, False, ""),
    (31, "Cast Aluminium Utensils", "Metal", "A", "old pressure cookers, kadhai, cast cookware", "115.00", 4.7, False, ""),
    (32, "Stainless Steel Utensils", "Metal", "A", "304 grade steel plates, vessels, cutlery", "52.00", 4.6, False, ""),
    (33, "Paint Tins & Aerosol Cans", "Metal", "C", "empty metal paint buckets, depressurized spray cans", "18.00", 4.1, True, "Lids secured; must be free of wet solvent puddles."),
    (34, "Heavy Iron & MS Scrap", "Metal", "B", "iron rods, grills, heavy steel brackets", "27.00", 4.5, False, ""),
    (35, "Tin Food Cans", "Metal", "B", "rinsed biscuit tins, canned food containers", "20.00", 4.2, False, ""),
    (36, "Insulated Copper Cable", "Metal", "B", "PVC-sheathed house wiring, extension cords", "185.00", 4.6, False, ""),
    (37, "Aluminium Extrusions", "Metal", "A", "window frame channels, sliding door tracks", "125.00", 4.7, False, ""),
    (38, "Zinc & Die-Cast Hardware", "Metal", "B", "door handles, lock bodies, die-cast parts", "85.00", 4.3, False, ""),
    (39, "Light Sheet Iron", "Metal", "C", "old trunk boxes, thin GI sheets, wire mesh", "22.00", 4.1, False, ""),

    # 40..54: E-Waste (15 items; #44, #47, #52 are hazardous)
    (40, "Old Mobile Phones", "E-Waste", "A", "smartphones, keypad feature phones with intact bodies", "180.00", 4.8, False, ""),
    (41, "Laptops & Notebooks", "E-Waste", "A", "non-working laptops, ultrabooks without swollen batteries", "140.00", 4.8, False, ""),
    (42, "Motherboards & Green PCBs", "E-Waste", "A", "desktop motherboards, gold-finger RAM sticks, circuit boards", "260.00", 4.9, False, ""),
    (43, "LED Monitors & Flat TVs", "E-Waste", "B", "cracked or dead LCD/LED monitors without mercury backlights", "45.00", 4.4, False, ""),
    (44, "Lead-Acid Batteries", "E-Waste", "C", "UPS inverter batteries, two-wheeler and car batteries", "78.00", 4.7, True, "Keep upright in leak-proof tray; acid-hazard handling required."),
    (45, "Power Supplies & Adapters", "E-Waste", "B", "laptop chargers, desktop SMPS units, phone bricks", "38.00", 4.3, False, ""),
    (46, "Routers & Set-Top Boxes", "E-Waste", "B", "Wi-Fi routers, modems, DTH receivers", "42.00", 4.4, False, ""),
    (47, "Lithium-Ion Batteries", "E-Waste", "C", "laptop battery packs, power banks, e-bike cells", "65.00", 4.6, True, "Tape terminals individually; store in fire-safe drum."),
    (48, "Hard Drives & SSDs", "E-Waste", "A", "3.5-inch HDDs, 2.5-inch drives, solid-state drives", "95.00", 4.6, False, ""),
    (49, "Printers & Scanners", "E-Waste", "C", "inkjet and laser printers with toner removed", "25.00", 4.1, False, ""),
    (50, "Keyboards, Mice & Remotes", "E-Waste", "C", "wired/wireless peripherals, TV remotes without cells", "18.00", 4.0, False, ""),
    (51, "Copper Transformer Coils", "E-Waste", "A", "stabilizer transformers, microwave copper coils", "130.00", 4.7, False, ""),
    (52, "CFL Tubes & Mercury Bulbs", "E-Waste", "C", "compact fluorescent lamps, long tubelights", "15.00", 4.2, True, "Wrap in cardboard sleeve to prevent glass breakage and mercury vapor."),
    (53, "Tablets & E-Readers", "E-Waste", "A", "old iPads, Android tablets, Kindle readers", "120.00", 4.6, False, ""),
    (54, "Small Kitchen Appliances", "E-Waste", "C", "mixers, electric kettles, irons, toasters", "28.00", 4.2, False, ""),
]


class Command(BaseCommand):
    help = 'Seeds GreenCycle users, 54 materials, Meena exact history, and 40+ round pickups.'

    def handle(self, *args, **options):
        with transaction.atomic():
            # Clear existing pickups so re-running seed_materials is clean and idempotent
            PickupItem.objects.all().delete()
            Pickup.objects.all().delete()

            # 1. Core Users
            ravi, _ = User.objects.update_or_create(
                username='Ravi',
                defaults={
                    'email': 'ravi@greencycle.local',
                    'user_type': 'collector',
                    'address': 'Plot 14, Industrial Estate, Kukatpally, Hyderabad',
                    'yard_name': 'Ravi Scrap Traders',
                    'is_address_verified': True,
                    'is_staff': True,
                    'is_superuser': True,
                },
            )
            ravi.set_password('secret123')
            ravi.save()

            meena, _ = User.objects.update_or_create(
                username='Meena',
                defaults={
                    'email': 'meena@greencycle.local',
                    'user_type': 'household',
                    'address': 'Flat 302, Green View Apartments, Kukatpally, Hyderabad',
                    'yard_name': '',
                    'is_address_verified': True,
                },
            )
            meena.set_password('secret123')
            meena.save()

            kiran, _ = User.objects.update_or_create(
                username='Kiran',
                defaults={
                    'email': 'kiran@greencycle.local',
                    'user_type': 'household',
                    'address': 'House 18, Madhapur Main Road, Hyderabad',
                    'yard_name': '',
                    'is_address_verified': False,
                },
            )
            kiran.set_password('secret123')
            kiran.save()

            # 6 additional generated households
            extra_households = []
            extra_specs = [
                ('ananya', '12B, Jubilee Hills Road 36, Hyderabad', True),
                ('vikram', '404, Banjara Enclave, Hyderabad', True),
                ('priya', '22, Miyapur Metro Colony, Hyderabad', False),
                ('suresh', '8-2-19, Ameerpet Cross, Hyderabad', True),
                ('divya', '105, Gachibowli Tech Park View, Hyderabad', False),
                ('karthik', '77, Kondapur Botanical Lane, Hyderabad', True),
            ]
            for uname, addr, verified in extra_specs:
                u, _ = User.objects.update_or_create(
                    username=uname,
                    defaults={
                        'email': f'{uname}@greencycle.local',
                        'user_type': 'household',
                        'address': addr,
                        'yard_name': '',
                        'is_address_verified': verified,
                    },
                )
                u.set_password('secret123')
                u.save()
                extra_households.append(u)

            # 2. Seed all 54 Materials with explicit IDs 1..54
            mat_by_id = {}
            for mid, name, mtype, grade, accepted, rate, rating, is_haz, note in MATERIALS_CATALOG:
                mat, _ = Material.objects.update_or_create(
                    id=mid,
                    defaults={
                        'name': name,
                        'material_type': mtype,
                        'grade': grade,
                        'accepted_items': accepted,
                        'image_url': f'https://picsum.photos/seed/material{mid}/400/300',
                        'rate_per_kg': Decimal(rate),
                        'rating': rating,
                        'is_hazardous': is_haz,
                        'handling_note': note,
                        'collector': ravi,
                    },
                )
                mat_by_id[mid] = mat

            today = timezone.localdate()
            now = timezone.now()

            def create_pickup(household, day_offset, slot, status_val, lines, missed_reason=''):
                sched_date = today + timedelta(days=day_offset)
                base_dt = timezone.make_aware(datetime.combine(sched_date, time(10, 30)))
                collected_at = base_dt if status_val in ('collected', 'weighed', 'credited') else None
                weighed_at = (base_dt + timedelta(minutes=20)) if status_val in ('weighed', 'credited') else None
                credited_at = (base_dt + timedelta(hours=5)) if status_val == 'credited' else None

                p = Pickup.objects.create(
                    household=household,
                    collector=ravi,
                    status=status_val,
                    scheduled_for=sched_date,
                    slot=slot,
                    address=household.address,
                    missed_reason=missed_reason,
                    collected_at=collected_at,
                    weighed_at=weighed_at,
                    credited_at=credited_at,
                )
                for mat_id, est_str, act_str in lines:
                    m = mat_by_id[mat_id]
                    est_wt = Decimal(est_str)
                    est_cr = (m.rate_per_kg * est_wt).quantize(Decimal('0.01'))
                    if act_str is not None:
                        act_wt = Decimal(act_str)
                        act_cr = (m.rate_per_kg * act_wt).quantize(Decimal('0.01'))
                    else:
                        act_wt = None
                        act_cr = None
                    PickupItem.objects.create(
                        pickup=p,
                        material=m,
                        material_name=m.name,
                        material_type=m.material_type,
                        rate_per_kg=m.rate_per_kg,
                        estimated_weight_kg=est_wt,
                        actual_weight_kg=act_wt,
                        estimated_credit=est_cr,
                        actual_credit=act_cr,
                    )
                return p

            # 3. Meena's exact seeded history:
            # - 3 days ago: credited (newspapers 8.00 -> 9.25 = 129.50; bottles 3.00 -> 2.40 = 52.80; total ₹182.30)
            create_pickup(
                meena,
                day_offset=-3,
                slot='morning',
                status_val='credited',
                lines=[
                    (2, '8.00', '9.25'),
                    (16, '3.00', '2.40'),
                ],
            )
            # - yesterday: weighed (cardboard 6.00 -> 5.50 at ₹8.00 = ₹44.00 pending)
            create_pickup(
                meena,
                day_offset=-1,
                slot='afternoon',
                status_val='weighed',
                lines=[
                    (3, '6.00', '5.50'),
                ],
            )
            # - 8 days ago: missed ("nobody home")
            create_pickup(
                meena,
                day_offset=-8,
                slot='morning',
                status_val='missed',
                lines=[
                    (4, '5.00', None),
                ],
                missed_reason='nobody home',
            )
            # - tomorrow: scheduled (newspapers and an old phone)
            create_pickup(
                meena,
                day_offset=1,
                slot='morning',
                status_val='scheduled',
                lines=[
                    (2, '6.00', None),
                    (40, '0.50', None),
                ],
            )

            # 4. Generate 42 realistic pickups across the 6 extra households + Kiran for Ravi's round & 7-day chart
            sample_patterns = [
                ('credited', [(2, '10.00', '10.50'), (15, '4.00', '3.80')]),
                ('credited', [(3, '12.00', '11.20'), (32, '5.00', '5.40')]),
                ('weighed', [(16, '6.00', '6.30'), (4, '8.00', '7.50')]),
                ('collected', [(1, '7.00', None), (30, '2.50', None)]),
                ('scheduled', [(2, '9.00', None), (20, '4.00', None)]),
                ('missed', [(10, '5.00', None)]),
                ('cancelled', [(6, '4.50', None)]),
            ]
            slots = ['morning', 'afternoon', 'evening']

            for idx in range(42):
                hh = extra_households[idx % len(extra_households)]
                st, lines = sample_patterns[idx % len(sample_patterns)]
                # Spread across the last 6 days (so all 7 days on chart have bars) and upcoming 2 days
                if st in ('credited', 'weighed'):
                    day_off = -(idx % 7)  # 0 to -6 (today back 6 days)
                elif st == 'collected':
                    day_off = 0
                elif st == 'scheduled':
                    day_off = (idx % 3) + 1
                else:
                    day_off = -((idx % 10) + 2)

                reason = 'Gate locked at scheduled slot' if st == 'missed' else ''
                create_pickup(
                    hh,
                    day_offset=day_off,
                    slot=slots[idx % 3],
                    status_val=st,
                    lines=lines,
                    missed_reason=reason,
                )

            # One scheduled pickup for Kiran
            create_pickup(
                kiran,
                day_offset=2,
                slot='evening',
                status_val='scheduled',
                lines=[
                    (2, '5.00', None),
                    (16, '3.50', None),
                ],
            )

        self.stdout.write(self.style.SUCCESS('Seeded 54 materials, users (Meena, Kiran, Ravi + 6 households), and round pickups!'))
