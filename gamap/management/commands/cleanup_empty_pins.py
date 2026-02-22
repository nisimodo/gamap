from django.core.management.base import BaseCommand
from gamap.models import Pin

class Command(BaseCommand):
    help = '筐体情報を含まないピンをデータベースから削除します'

    def handle(self, *args, **options):
        # 筐体情報を含まないピンを取得
        empty_pins = Pin.objects.filter(cabinet_infos__isnull=True)
        
        count = empty_pins.count()
        
        if count == 0:
            self.stdout.write(self.style.SUCCESS('削除対象のピンはありません'))
            return
        
        # 確認メッセージ
        self.stdout.write(f'削除対象: {count} 件のピン')
        
        # ピンを削除
        empty_pins.delete()
        
        self.stdout.write(self.style.SUCCESS(f'成功: {count} 件のピンを削除しました'))
