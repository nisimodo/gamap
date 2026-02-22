from django.db import migrations, models
import uuid
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('gamap', '0003_cabinetinfo_machine_count'),
    ]

    operations = [
        migrations.CreateModel(
            name='PinComment',
            fields=[
                ('id', models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False, serialize=False)),
                ('content', models.TextField()),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('created_by', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='pin_comments', to='gamap.customuser')),
                ('pin', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='comments', to='gamap.pin')),
            ],
            options={
                'db_table': 'pin_comment',
            },
        ),
        migrations.AddIndex(
            model_name='pincomment',
            index=models.Index(fields=['pin', 'created_at'], name='pin_commen_pin_id_4d7c8f_idx'),
        ),
    ]
