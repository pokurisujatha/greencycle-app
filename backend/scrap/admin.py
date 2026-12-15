from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Material, Pickup, PickupItem


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'user_type', 'is_address_verified', 'yard_name', 'is_staff')
    fieldsets = UserAdmin.fieldsets + (
        ('GreenCycle Details', {
            'fields': ('user_type', 'address', 'yard_name', 'is_address_verified')
        }),
    )


@admin.register(Material)
class MaterialAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'material_type', 'grade', 'rate_per_kg', 'is_hazardous', 'collector')
    list_filter = ('material_type', 'grade', 'is_hazardous')
    search_fields = ('name', 'accepted_items')


class PickupItemInline(admin.TabularInline):
    model = PickupItem
    extra = 0


@admin.register(Pickup)
class PickupAdmin(admin.ModelAdmin):
    list_display = ('id', 'household', 'collector', 'status', 'scheduled_for', 'slot')
    list_filter = ('status', 'slot', 'scheduled_for')
    inlines = [PickupItemInline]


@admin.register(PickupItem)
class PickupItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'pickup', 'material_name', 'rate_per_kg', 'estimated_weight_kg', 'actual_weight_kg', 'actual_credit')
