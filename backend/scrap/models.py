from decimal import Decimal
from django.db import models
from django.contrib.auth.models import AbstractUser


class User(AbstractUser):
    USER_TYPE_CHOICES = [
        ('household', 'Household'),
        ('collector', 'Collector'),
    ]
    user_type = models.CharField(max_length=20, choices=USER_TYPE_CHOICES, default='household')
    address = models.TextField(blank=True, default='')
    yard_name = models.CharField(max_length=150, blank=True, default='')
    is_address_verified = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.username} ({self.user_type})"


class Material(models.Model):
    MATERIAL_TYPE_CHOICES = [
        ('Paper', 'Paper'),
        ('Plastic', 'Plastic'),
        ('Metal', 'Metal'),
        ('E-Waste', 'E-Waste'),
        ('Glass', 'Glass'),
    ]
    GRADE_CHOICES = [
        ('A', 'Grade A'),
        ('B', 'Grade B'),
        ('C', 'Grade C'),
    ]
    name = models.CharField(max_length=150)
    material_type = models.CharField(max_length=30, choices=MATERIAL_TYPE_CHOICES)
    grade = models.CharField(max_length=5, choices=GRADE_CHOICES, default='A')
    accepted_items = models.TextField()
    image_url = models.URLField(max_length=500, blank=True, default='')
    rate_per_kg = models.DecimalField(max_digits=10, decimal_places=2)
    rating = models.FloatField(default=4.5)
    is_hazardous = models.BooleanField(default=False)
    handling_note = models.TextField(blank=True, default='')
    collector = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='materials',
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ['id']

    def __str__(self):
        return f"{self.name} (₹{self.rate_per_kg}/kg)"


class Pickup(models.Model):
    STATUS_SCHEDULED = 'scheduled'
    STATUS_COLLECTED = 'collected'
    STATUS_WEIGHED = 'weighed'
    STATUS_CREDITED = 'credited'
    STATUS_MISSED = 'missed'
    STATUS_CANCELLED = 'cancelled'

    STATUS_CHOICES = [
        (STATUS_SCHEDULED, 'Scheduled'),
        (STATUS_COLLECTED, 'Collected'),
        (STATUS_WEIGHED, 'Weighed'),
        (STATUS_CREDITED, 'Credited'),
        (STATUS_MISSED, 'Missed'),
        (STATUS_CANCELLED, 'Cancelled'),
    ]

    SLOT_CHOICES = [
        ('morning', 'Morning'),
        ('afternoon', 'Afternoon'),
        ('evening', 'Evening'),
    ]

    household = models.ForeignKey(User, on_delete=models.CASCADE, related_name='household_pickups')
    collector = models.ForeignKey(User, on_delete=models.CASCADE, related_name='collector_pickups')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_SCHEDULED)
    scheduled_for = models.DateField()
    slot = models.CharField(max_length=20, choices=SLOT_CHOICES, default='morning')
    address = models.TextField()
    missed_reason = models.TextField(blank=True, default='')
    collected_at = models.DateTimeField(null=True, blank=True)
    weighed_at = models.DateTimeField(null=True, blank=True)
    credited_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-scheduled_for', '-id']

    def __str__(self):
        return f"Pickup #{self.id} - {self.household.username} ({self.status})"


class PickupItem(models.Model):
    pickup = models.ForeignKey(Pickup, on_delete=models.CASCADE, related_name='items')
    material = models.ForeignKey(Material, on_delete=models.SET_NULL, null=True, blank=True)
    material_name = models.CharField(max_length=150)
    material_type = models.CharField(max_length=30)
    rate_per_kg = models.DecimalField(max_digits=10, decimal_places=2)
    estimated_weight_kg = models.DecimalField(max_digits=10, decimal_places=2)
    actual_weight_kg = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    estimated_credit = models.DecimalField(max_digits=10, decimal_places=2)
    actual_credit = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    class Meta:
        ordering = ['id']

    @property
    def weight_difference_kg(self):
        if self.actual_weight_kg is None:
            return None
        diff = (self.actual_weight_kg - self.estimated_weight_kg).quantize(Decimal('0.01'))
        return f"{diff:.2f}"

    def __str__(self):
        return f"Line #{self.id} ({self.material_name}) on Pickup #{self.pickup_id}"
