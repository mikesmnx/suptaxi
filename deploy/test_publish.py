import io
from pathlib import Path
import tarfile
import tempfile
import unittest

from publish import KEEP, publish


class ReleaseTest(unittest.TestCase):
    def test_release(self):
        data = Path("site.tar").read_bytes()
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            current = root / "current"
            for i in range(KEEP + 1):
                publish(root, f"{i:040x}", data)
                self.assertTrue(current.readlink().name.startswith(f"{i:040x}-"))
            self.assertEqual(len(list(root.glob("*-*"))), KEEP)
            self.assertEqual((current / "index.html").read_bytes(), Path("dist/index.html").read_bytes())
            for asset in ("assets/paddle-v1.svg", "assets/sup-taxi-v2.png"):
                self.assertEqual((current / asset).read_bytes(), (Path("dist") / asset).read_bytes())

            active = current.readlink()
            for name in ("unexpected.txt", "index.html"):
                incomplete = io.BytesIO()
                with tarfile.open(fileobj=incomplete, mode="w") as archive:
                    archive.add("dist/index.html", arcname=name)
                with self.assertRaises(ValueError):
                    publish(root, "b" * 40, incomplete.getvalue())
                self.assertEqual(current.readlink(), active)
                self.assertEqual(len(list(root.glob("*-*"))), KEEP)


if __name__ == "__main__":
    unittest.main()
