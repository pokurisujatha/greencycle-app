from rest_framework.permissions import BasePermission


class IsCollector(BasePermission):
    message = 'Collector access required.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.user_type == 'collector')


class IsHousehold(BasePermission):
    message = 'Household access required.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.user_type == 'household')
