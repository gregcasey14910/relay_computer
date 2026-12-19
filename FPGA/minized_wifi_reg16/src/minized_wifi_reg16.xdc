# MiniZed pins for minized_wifi_reg16 (from Avnet minized_petalinux.xdc and the minized 1.4 board file)

# Wi-Fi / Bluetooth module (Murata 1DX)
set_property -dict {PACKAGE_PIN J15 IOSTANDARD LVCMOS33} [get_ports WL_SDIO_CLK]
set_property -dict {PACKAGE_PIN J11 IOSTANDARD LVCMOS33} [get_ports WL_SDIO_CMD]
set_property -dict {PACKAGE_PIN J13 IOSTANDARD LVCMOS33} [get_ports {WL_SDIO_DAT[0]}]
set_property -dict {PACKAGE_PIN H11 IOSTANDARD LVCMOS33} [get_ports {WL_SDIO_DAT[1]}]
set_property -dict {PACKAGE_PIN K15 IOSTANDARD LVCMOS33} [get_ports {WL_SDIO_DAT[2]}]
set_property -dict {PACKAGE_PIN J14 IOSTANDARD LVCMOS33} [get_ports {WL_SDIO_DAT[3]}]
set_property -dict {PACKAGE_PIN K11 IOSTANDARD LVCMOS33} [get_ports WL_REG_ON]
set_property -dict {PACKAGE_PIN K12 IOSTANDARD LVCMOS33} [get_ports WL_HOST_WAKE]
set_property -dict {PACKAGE_PIN G14 IOSTANDARD LVCMOS33} [get_ports BT_TXD_OUT]
set_property -dict {PACKAGE_PIN G11 IOSTANDARD LVCMOS33} [get_ports BT_RXD_IN]
set_property -dict {PACKAGE_PIN H12 IOSTANDARD LVCMOS33} [get_ports BT_RTS_OUT_N]
set_property -dict {PACKAGE_PIN G12 IOSTANDARD LVCMOS33} [get_ports BT_CTS_IN_N]
set_property -dict {PACKAGE_PIN H13 IOSTANDARD LVCMOS33} [get_ports BT_REG_ON]
set_property -dict {PACKAGE_PIN H14 IOSTANDARD LVCMOS33} [get_ports BT_HOST_WAKE]

# SDIO lines must idle high (SD spec); the PL's weak pull-ups do that
set_property PULLUP true [get_ports WL_SDIO_CMD]
set_property PULLUP true [get_ports {WL_SDIO_DAT[*]}]

# PL LED (bi-colour) and switch
set_property -dict {PACKAGE_PIN E13 IOSTANDARD LVCMOS33} [get_ports {pl_led_g_tri_o[0]}]
set_property -dict {PACKAGE_PIN E12 IOSTANDARD LVCMOS33} [get_ports {pl_led_r_tri_o[0]}]
set_property -dict {PACKAGE_PIN E11 IOSTANDARD LVCMOS33} [get_ports {pl_sw_tri_i[0]}]

# AXI I2C on the Arduino shield header (also the on-board motion sensor)
set_property -dict {PACKAGE_PIN F15 IOSTANDARD LVCMOS33} [get_ports iic_sda_io]
set_property -dict {PACKAGE_PIN G15 IOSTANDARD LVCMOS33} [get_ports iic_scl_io]
