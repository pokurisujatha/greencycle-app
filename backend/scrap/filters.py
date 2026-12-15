import django_filters
from .models import Material


class MaterialFilter(django_filters.FilterSet):
    material_type = django_filters.CharFilter(field_name='material_type', lookup_expr='exact')
    grade = django_filters.CharFilter(field_name='grade', lookup_expr='exact')
    min_rate = django_filters.NumberFilter(field_name='rate_per_kg', lookup_expr='gte')
    is_hazardous = django_filters.BooleanFilter(field_name='is_hazardous')

    class Meta:
        model = Material
        fields = ['material_type', 'grade', 'min_rate', 'is_hazardous']
