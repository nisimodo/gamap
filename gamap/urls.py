from django.urls import path
from . import views

urlpatterns = [
    # ページ
    path('', views.map_view, name='map'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),
    path('profile/', views.profile_view, name='profile'),
    path('advanced-search/', views.advanced_search_view, name='advanced_search'),
    
    # API
    path('api/pins/', views.get_pins_api, name='get_pins_api'),
    path('api/pin/create/', views.create_pin_api, name='create_pin_api'),
    path('api/cabinet-info/save/', views.save_cabinet_info_api, name='save_cabinet_info_api'),
    path('api/pin/<str:pin_id>/', views.get_pin_detail_api, name='get_pin_detail_api'),
    path('api/cabinet-info/<str:cabinet_info_id>/', views.get_cabinet_info_api, name='get_cabinet_info_api'),
    path('api/cabinet-info/<str:cabinet_info_id>/edit/', views.edit_cabinet_info_api, name='edit_cabinet_info_api'),
    path('api/cabinet-info/<str:cabinet_info_id>/update/', views.update_cabinet_info_api, name='update_cabinet_info_api'),
    path('api/cabinet-info/<str:cabinet_info_id>/delete/', views.delete_cabinet_info_api, name='delete_cabinet_info_api'),
    path('api/search/', views.search_pins_api, name='search_pins_api'),
    path('api/pin/<str:pin_id>/comments/', views.pin_comments_api, name='pin_comments_api'),
    path('api/advanced-search/', views.advanced_search_api, name='advanced_search_api'),
    path('api/cabinet-types/', views.get_cabinet_types_api, name='get_cabinet_types_api'),
]
