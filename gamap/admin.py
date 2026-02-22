from django.contrib import admin
from .models import CustomUser, Pin, CabinetInfo, PinComment

@admin.register(CustomUser)
class CustomUserAdmin(admin.ModelAdmin):
    list_display = ('username', 'is_active', 'created_at')
    search_fields = ('username',)

@admin.register(Pin)
class PinAdmin(admin.ModelAdmin):
    list_display = ('id', 'latitude', 'longitude', 'created_by', 'created_at')
    search_fields = ('created_by__username',)
    date_hierarchy = 'created_at'

@admin.register(CabinetInfo)
class CabinetInfoAdmin(admin.ModelAdmin):
    list_display = ('building_name', 'cabinet_type', 'price', 'song_count', 'created_by')
    list_filter = ('cabinet_type', 'price', 'song_count', 'prefecture')
    search_fields = ('building_name', 'pin__id')


@admin.register(PinComment)
class PinCommentAdmin(admin.ModelAdmin):
    list_display = ('pin', 'created_by', 'created_at')
    search_fields = ('pin__id', 'created_by__username', 'content')
    date_hierarchy = 'created_at'
