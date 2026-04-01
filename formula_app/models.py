
from django.db import models

class Calculation(models.Model):
    description = models.CharField(max_length=200)
    value_a = models.FloatField()
    value_b = models.FloatField()
    formula = models.CharField(max_length=200)
    result = models.FloatField(null=True, blank=True)

    def __str__(self):
        return self.description