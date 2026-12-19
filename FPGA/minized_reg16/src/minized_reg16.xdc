# MiniZed PL pins (Avnet board file minized 1.4)
# I2C on the Arduino shield header (pins 9/10). The on-board motion sensor shares this bus
# (0x1D/0x1E). Pull-ups come from the board / ESP32 side; the FPGA only drives SDA low.
set_property -dict {PACKAGE_PIN G15 IOSTANDARD LVCMOS33} [get_ports scl]
set_property -dict {PACKAGE_PIN F15 IOSTANDARD LVCMOS33} [get_ports sda]
set_property -dict {PACKAGE_PIN E13 IOSTANDARD LVCMOS33} [get_ports led_g]
set_property -dict {PACKAGE_PIN E12 IOSTANDARD LVCMOS33} [get_ports led_r]
