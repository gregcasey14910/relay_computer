"""PC_RC_CTRL: write BASIC, compile it for the relay computer, download and run it.

    python pc_rc_ctrl.py [program.bas | program.asm]
"""
import sys

try:
    import PIL  # noqa: F401
    import serial  # noqa: F401
except ImportError as exc:
    sys.exit(f"{exc}:  python -m pip install pyserial pillow")

from rcctrl.gui import main

main(sys.argv[1] if len(sys.argv) > 1 else None)
