from django.db import models
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager
from django.utils import timezone
import uuid

class CustomUserManager(BaseUserManager):
    def create_user(self, username, password=None):
        if not username:
            raise ValueError('ユーザー名は必須です')
        user = self.model(username=username)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, username, password=None):
        user = self.create_user(username, password)
        user.is_admin = True
        user.save(using=self._db)
        return user


class CustomUser(AbstractBaseUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    username = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=True)
    is_admin = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = CustomUserManager()

    USERNAME_FIELD = 'username'
    REQUIRED_FIELDS = []

    class Meta:
        db_table = 'custom_user'

    def __str__(self):
        return self.username


class Pin(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    latitude = models.FloatField()
    longitude = models.FloatField()
    building_name = models.CharField(max_length=255, blank=True)
    prefecture = models.CharField(max_length=50, blank=True)
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='pins')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'pin'
        indexes = [
            models.Index(fields=['latitude', 'longitude']),
        ]

    def __str__(self):
        return f"Pin at ({self.latitude}, {self.longitude})"


# 筐体タイプの定義
CABINET_TYPES = [
    ('bemani', 'BEMANI筐体'),
    ('taiko', '太鼓の達人'),
    ('maimai', 'maimai'),
    ('chunithm', 'CHUNITHM'),
    ('sdvx', 'SOUND VOLTEX'),
    ('ddr', 'Dance Dance Revolution'),
    ('popn', 'pop\'n music'),
    ('other', 'その他'),
]

PRICE_CHOICES = [
    ('100', '100円'),
    ('200', '200円'),
    ('300', '300円'),
    ('400', '400円'),
    ('500', '500円以上'),
    ('free', 'フリー'),
]

PREFECTURE_CHOICES = [
    ('other', 'その他'),
    ('hokkaido', '北海道'),
    ('aomori', '青森県'),
    ('iwate', '岩手県'),
    ('miyagi', '宮城県'),
    ('akita', '秋田県'),
    ('yamagata', '山形県'),
    ('fukushima', '福島県'),
    ('ibaraki', '茨城県'),
    ('tochigi', '栃木県'),
    ('gunma', '群馬県'),
    ('saitama', '埼玉県'),
    ('chiba', '千葉県'),
    ('tokyo', '東京都'),
    ('kanagawa', '神奈川県'),
    ('niigata', '新潟県'),
    ('toyama', '富山県'),
    ('ishikawa', '石川県'),
    ('fukui', '福井県'),
    ('yamanashi', '山梨県'),
    ('nagano', '長野県'),
    ('gifu', '岐阜県'),
    ('shizuoka', '静岡県'),
    ('aichi', '愛知県'),
    ('mie', '三重県'),
    ('shiga', '滋賀県'),
    ('kyoto', '京都府'),
    ('osaka', '大阪府'),
    ('hyogo', '兵庫県'),
    ('nara', '奈良県'),
    ('wakayama', '和歌山県'),
    ('tottori', '鳥取県'),
    ('shimane', '島根県'),
    ('okayama', '岡山県'),
    ('hiroshima', '広島県'),
    ('yamaguchi', '山口県'),
    ('tokushima', '徳島県'),
    ('kagawa', '香川県'),
    ('ehime', '愛媛県'),
    ('kochi', '高知県'),
    ('fukuoka', '福岡県'),
    ('saga', '佐賀県'),
    ('nagasaki', '長崎県'),
    ('kumamoto', '熊本県'),
    ('oita', '大分県'),
    ('miyazaki', '宮崎県'),
    ('kagoshima', '鹿児島県'),
    ('okinawa', '沖縄県'),
]

SONG_COUNT_CHOICES = [
    (1, '1曲'),
    (2, '2曲'),
    (3, '3曲'),
    (4, '4曲'),
    (5, '5曲'),
    (6, '6曲'),
    (7, '7曲'),
    (8, '8曲'),
    (9, '9曲'),
    (10, '10曲以上'),
]

MACHINE_COUNT_CHOICES = [
    (1, '1台'),
    (2, '2台'),
    (3, '3台'),
    (4, '4台'),
    (5, '5台'),
    (6, '6台'),
    (7, '7台'),
    (8, '8台'),
    (9, '9台'),
    (10, '10台以上'),
]


class CabinetInfo(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    pin = models.ForeignKey(Pin, on_delete=models.CASCADE, related_name='cabinet_infos')
    building_name = models.CharField(max_length=255, blank=True)
    cabinet_type = models.CharField(max_length=50, choices=CABINET_TYPES)
    price = models.CharField(max_length=20, choices=PRICE_CHOICES, default='100')
    song_count = models.IntegerField(choices=SONG_COUNT_CHOICES, default=3)
    machine_count = models.IntegerField(choices=MACHINE_COUNT_CHOICES, default=1)
    prefecture = models.CharField(max_length=50, choices=PREFECTURE_CHOICES, default='other')
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='cabinet_infos')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'cabinet_info'
        indexes = [
            models.Index(fields=['pin', 'cabinet_type']),
        ]

    def __str__(self):
        return f"{self.building_name} - {self.get_cabinet_type_display()}"


class PinComment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    pin = models.ForeignKey(Pin, on_delete=models.CASCADE, related_name='comments')
    content = models.TextField()
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='pin_comments')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'pin_comment'
        indexes = [
            models.Index(fields=['pin', 'created_at']),
        ]

    def __str__(self):
        return f"Comment by {self.created_by} on {self.pin_id}"

