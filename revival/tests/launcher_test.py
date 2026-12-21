"""Check the stable launcher fails cleanly instead of changing browser origin."""
import socket
import subprocess
import sys
import unittest
from pathlib import Path

LAUNCHER = Path(__file__).resolve().parents[1] / 'public' / 'Start-Checkmate.py'

class LauncherPortTest(unittest.TestCase):
    def test_occupied_requested_port_reports_stable_origin_recovery(self):
        with socket.socket() as holder:
            holder.bind(('127.0.0.1', 0))
            port = holder.getsockname()[1]
            holder.listen(1)
            result = subprocess.run([sys.executable, str(LAUNCHER), '--port', str(port), '--no-open'], capture_output=True, text=True, timeout=5)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(f'http://127.0.0.1:{port}/', result.stderr)
        self.assertIn('reuse that tab', result.stderr)
        self.assertIn('separate browser origin', result.stderr)

if __name__ == '__main__':
    unittest.main()
