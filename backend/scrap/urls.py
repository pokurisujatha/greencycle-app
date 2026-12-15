from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views

urlpatterns = [
    # Auth & Profile
    path('users/register/', views.RegisterView.as_view(), name='user-register'),
    path('users/login/', TokenObtainPairView.as_view(), name='user-login'),
    path('users/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('users/logout/', views.LogoutView.as_view(), name='user-logout'),
    path('users/profile/', views.ProfileView.as_view(), name='user-profile'),

    # Public & Authenticated Materials
    path('materials/', views.MaterialListView.as_view(), name='material-list'),
    path('materials/<int:pk>/', views.MaterialDetailView.as_view(), name='material-detail'),
    path('material-types/', views.MaterialTypesView.as_view(), name='material-types'),

    # Household Pickups & Earnings
    path('pickups/', views.PickupListCreateView.as_view(), name='pickup-list-create'),
    path('pickups/<int:pk>/', views.PickupDetailView.as_view(), name='pickup-detail'),
    path('pickups/<int:pk>/items/', views.PickupItemsListView.as_view(), name='pickup-items'),
    path('pickups/<int:pk>/cancel/', views.PickupCancelView.as_view(), name='pickup-cancel'),
    path('earnings/', views.HouseholdEarningsView.as_view(), name='household-earnings'),

    # Collector Round, Weighing, Materials & Dashboard
    path('collector/round/', views.CollectorRoundView.as_view(), name='collector-round'),
    path('collector/pickups/<int:pk>/', views.CollectorPickupDetailView.as_view(), name='collector-pickup-detail'),
    path('collector/pickups/<int:pk>/status/', views.CollectorStatusUpdateView.as_view(), name='collector-pickup-status'),
    path('collector/pickups/<int:pk>/weigh/', views.CollectorWeighView.as_view(), name='collector-pickup-weigh'),
    path('collector/materials/', views.CollectorMaterialListCreateView.as_view(), name='collector-materials'),
    path('collector/materials/<int:pk>/', views.CollectorMaterialDetailView.as_view(), name='collector-material-detail'),
    path('collector/dashboard/', views.CollectorDashboardView.as_view(), name='collector-dashboard'),
]
