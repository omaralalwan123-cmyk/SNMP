from io import StringIO
from unittest.mock import patch

from django.core.management import call_command, CommandError
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Device, Metric
from .snmp_utils import poll_device_snmp


class SimulateScenarioCommandTests(TestCase):
    def setUp(self):
        self.device = Device.objects.create(ip_address='192.0.2.1')

    @patch('monitoring.management.commands.simulate_scenario.time.sleep', side_effect=KeyboardInterrupt)
    def test_continuous_mode_records_samples_until_interrupted(self, _sleep):
        output = StringIO()
        call_command(
            'simulate_scenario',
            'normal',
            '--device',
            str(self.device.pk),
            '--continuous',
            stdout=output,
        )

        metric = Metric.objects.get(device=self.device)
        self.assertGreaterEqual(metric.cpu_usage, 10)
        self.assertLessEqual(metric.cpu_usage, 45)
        self.assertGreaterEqual(metric.memory_usage, 15)
        self.assertLessEqual(metric.memory_usage, 60)
        self.assertIn('RAM=', output.getvalue())

    def test_unreachable_scenario_leaves_cpu_and_ram_unset(self):
        call_command(
            'simulate_scenario',
            'unreachable',
            '--device',
            str(self.device.pk),
            stdout=StringIO(),
        )

        metric = Metric.objects.get(device=self.device)
        self.assertIsNone(metric.cpu_usage)
        self.assertIsNone(metric.memory_usage)

    def test_high_memory_scenario_records_high_ram_usage(self):
        call_command(
            'simulate_scenario',
            'high-memory',
            '--device',
            str(self.device.pk),
            stdout=StringIO(),
        )

        metric = Metric.objects.get(device=self.device)
        self.assertGreaterEqual(metric.memory_usage, 80)
        self.assertLessEqual(metric.memory_usage, 98)
        self.assertGreaterEqual(metric.cpu_usage, 10)
        self.assertLessEqual(metric.cpu_usage, 45)

    def test_continuous_mode_rejects_non_positive_interval(self):
        with self.assertRaises(CommandError):
            call_command(
                'simulate_scenario',
                'normal',
                '--device',
                str(self.device.pk),
                '--continuous',
                '--interval',
                '0',
                stdout=StringIO(),
            )

    @patch('monitoring.management.commands.simulate_scenario.time.sleep', side_effect=KeyboardInterrupt)
    def test_continuous_all_mode_records_samples_for_every_device(self, _sleep):
        second_device = Device.objects.create(ip_address='192.0.2.2')
        call_command(
            'simulate_scenario',
            'normal',
            '--device',
            'all',
            '--continuous',
            stdout=StringIO(),
        )

        self.assertEqual(Metric.objects.filter(device__in=[self.device, second_device]).count(), 2)

    def test_continuous_all_mode_includes_devices_added_while_running(self):
        second_device = None
        sleep_calls = 0

        def add_device_between_samples(_interval):
            nonlocal second_device, sleep_calls
            sleep_calls += 1
            if sleep_calls == 1:
                second_device = Device.objects.create(ip_address='192.0.2.3')
            else:
                raise KeyboardInterrupt

        with patch(
            'monitoring.management.commands.simulate_scenario.time.sleep',
            side_effect=add_device_between_samples,
        ):
            call_command(
                'simulate_scenario',
                'normal',
                '--device',
                'all',
                '--continuous',
                stdout=StringIO(),
            )

        self.assertIsNotNone(second_device)
        self.assertTrue(Metric.objects.filter(device=second_device).exists())


class DeviceCommunityTests(TestCase):
    def test_create_device_stores_community_without_returning_it(self):
        response = APIClient().post(
            '/api/devices/',
            {'ip_address': '192.0.2.10', 'community_string': 'private-community'},
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        device = Device.objects.get(ip_address='192.0.2.10')
        self.assertEqual(device.community_string, 'private-community')
        self.assertNotIn('community_string', response.data)

    @patch('monitoring.snmp_utils.query_device')
    def test_poll_uses_devices_community_string(self, query_device):
        device = Device.objects.create(
            ip_address='192.0.2.11',
            community_string='device-specific-community',
        )
        query_device.return_value = {
            'success': True,
            'cpu': 20,
            'down_interfaces': [],
            'interfaces_up': 1,
            'interfaces_total': 1,
        }

        poll_device_snmp(device)

        query_device.assert_called_once_with('192.0.2.11', 'device-specific-community')
