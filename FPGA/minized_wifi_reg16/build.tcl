# build.tcl - MiniZed Wi-Fi register test: the 16-bit register behind an AXI GPIO, for Linux to drive.
#
#   cd FPGA\minized_wifi_reg16
#   D:\Xilinx\Vivado\2021.1\bin\vivado.bat -mode batch -source build.tcl
#
# This bitstream is loaded from the running factory Linux (cat .bin > /dev/xdevcfg), so it must
# keep everything that Linux was booted with, at the same addresses (read from /proc/device-tree):
#   0x41200000 AXI GPIO dual 1+1 out  PL LED green / red
#   0x41210000 AXI GPIO 1 in          PL switch
#   0x41220000 AXI GPIO 8             unused
#   0x41600000 AXI I2C                interrupt F2P[1], shield SDA/SCL
#   0x43C00000 UART 16550             interrupt F2P[0], Bluetooth, xin = FCLK1 (48 MHz)
#   Wi-Fi SDIO0 + EMIO GPIO pass-through (wifi_io.v)
# and adds:
#   0x41230000 AXI GPIO dual 32 out / 32 in  ->  reg16_core (the register R)
# Clocks: Linux set FCLK0 = 100 MHz, FCLK1 = 48 MHz; the PS settings here only steer timing.
#
# Output in out\ : minized_wifi_reg16.bit and .bin (the .bin is for /dev/xdevcfg)

set here  [file normalize [file dirname [info script]]]
set proj  minized_wifi_reg16
set part  xc7z007sclg225-1
set bd    system

file delete -force $here/build
file mkdir $here/out
create_project $proj $here/build -part $part
set bp [lindex [get_board_parts -quiet -latest_file_version *minized*] 0]
if {$bp eq ""} { error "MiniZed board file not installed" }
set_property board_part $bp [current_project]

add_files -norecurse [list $here/src/reg16_core.v $here/src/wifi_io.v]
add_files -fileset constrs_1 -norecurse $here/src/$proj.xdc
update_compile_order -fileset sources_1

create_bd_design $bd

# ---- PS7: board preset, then what the factory image uses ----
set ps [create_bd_cell -type ip -vlnv xilinx.com:ip:processing_system7 ps7]
apply_bd_automation -rule xilinx.com:bd_rule:processing_system7 \
    -config {make_external "FIXED_IO, DDR" apply_board_preset "1" Master "Disable" Slave "Disable"} $ps
set_property -dict [list \
    CONFIG.PCW_USE_M_AXI_GP0 {1} \
    CONFIG.PCW_EN_CLK0_PORT {1} \
    CONFIG.PCW_EN_CLK1_PORT {1} \
    CONFIG.PCW_FPGA0_PERIPHERAL_FREQMHZ {100} \
    CONFIG.PCW_FPGA1_PERIPHERAL_FREQMHZ {48} \
    CONFIG.PCW_GPIO_EMIO_GPIO_ENABLE {1} \
    CONFIG.PCW_GPIO_EMIO_GPIO_IO {4} \
    CONFIG.PCW_SD0_PERIPHERAL_ENABLE {1} \
    CONFIG.PCW_SD0_SD0_IO {EMIO} \
    CONFIG.PCW_SD0_GRP_CD_ENABLE {1} \
    CONFIG.PCW_SD0_GRP_CD_IO {EMIO} \
    CONFIG.PCW_SD0_GRP_WP_ENABLE {1} \
    CONFIG.PCW_SD0_GRP_WP_IO {EMIO} \
    CONFIG.PCW_USE_FABRIC_INTERRUPT {1} \
    CONFIG.PCW_IRQ_F2P_INTR {1} \
] $ps

# ---- AXI peripherals ----
proc gpio {name dict} {
    set c [create_bd_cell -type ip -vlnv xilinx.com:ip:axi_gpio $name]
    set_property -dict [concat [list CONFIG.GPIO_BOARD_INTERFACE {Custom} CONFIG.USE_BOARD_FLOW {false}] $dict] $c
    return $c
}
gpio axi_gpio_led  {CONFIG.C_IS_DUAL 1 CONFIG.C_GPIO_WIDTH 1 CONFIG.C_GPIO2_WIDTH 1 CONFIG.C_ALL_OUTPUTS 1 CONFIG.C_ALL_OUTPUTS_2 1}
gpio axi_gpio_sw   {CONFIG.C_GPIO_WIDTH 1 CONFIG.C_ALL_INPUTS 1}
gpio axi_gpio_8    {CONFIG.C_GPIO_WIDTH 8}
gpio axi_gpio_reg  {CONFIG.C_IS_DUAL 1 CONFIG.C_GPIO_WIDTH 32 CONFIG.C_GPIO2_WIDTH 32 CONFIG.C_ALL_OUTPUTS 1 CONFIG.C_ALL_INPUTS_2 1}
create_bd_cell -type ip -vlnv xilinx.com:ip:axi_iic axi_iic_0
set uart [create_bd_cell -type ip -vlnv xilinx.com:ip:axi_uart16550 bt_uart]
set_property -dict [list CONFIG.C_HAS_EXTERNAL_XIN {1} CONFIG.C_EXTERNAL_XIN_CLK_HZ_d {48} CONFIG.C_EXTERNAL_XIN_CLK_HZ {48000000}] $uart

foreach c {axi_gpio_led axi_gpio_sw axi_gpio_8 axi_gpio_reg axi_iic_0 bt_uart} {
    apply_bd_automation -rule xilinx.com:bd_rule:axi4 \
        -config {Master "/ps7/M_AXI_GP0" Clk "/ps7/FCLK_CLK0 (100 MHz)"} [get_bd_intf_pins $c/S_AXI]
}

# addresses must match the factory device tree (the automation assigns them in creation order;
# check rather than trust it)
foreach {c off} {axi_gpio_led 0x41200000 axi_gpio_sw 0x41210000 axi_gpio_8 0x41220000
                 axi_gpio_reg 0x41230000 axi_iic_0 0x41600000 bt_uart 0x43C00000} {
    set seg [get_bd_addr_segs -of_objects [get_bd_addr_spaces ps7/Data] -filter "NAME =~ *${c}*"]
    set got [get_property OFFSET $seg]
    if {[expr {$got}] != [expr {$off}]} { error "$c is at $got, must be $off" }
    puts "INFO: $c at $got"
}

# ---- external pins ----
foreach {p c i} {pl_led_g axi_gpio_led GPIO  pl_led_r axi_gpio_led GPIO2  pl_sw axi_gpio_sw GPIO} {
    create_bd_intf_port -mode Master -vlnv xilinx.com:interface:gpio_rtl:1.0 $p
    connect_bd_intf_net [get_bd_intf_ports $p] [get_bd_intf_pins $c/$i]
}
create_bd_intf_port -mode Master -vlnv xilinx.com:interface:iic_rtl:1.0 iic
connect_bd_intf_net [get_bd_intf_ports iic] [get_bd_intf_pins axi_iic_0/IIC]

# ---- interrupts: F2P[0] = UART, F2P[1] = I2C ----
set cc [create_bd_cell -type ip -vlnv xilinx.com:ip:xlconcat irq_concat]
set_property CONFIG.NUM_PORTS 2 $cc
connect_bd_net [get_bd_pins bt_uart/ip2intc_irpt]   [get_bd_pins irq_concat/In0]
connect_bd_net [get_bd_pins axi_iic_0/iic2intc_irpt] [get_bd_pins irq_concat/In1]
connect_bd_net [get_bd_pins irq_concat/dout]        [get_bd_pins ps7/IRQ_F2P]

# ---- UART clock ----
connect_bd_net [get_bd_pins ps7/FCLK_CLK1] [get_bd_pins bt_uart/xin]

# ---- Wi-Fi / Bluetooth pass-through ----
create_bd_cell -type module -reference wifi_io wifi
foreach {a b} {
    ps7/SDIO0_CLK     wifi/sdio_clk      ps7/SDIO0_CLK_FB  wifi/sdio_clk_fb
    ps7/SDIO0_CMD_O   wifi/sdio_cmd_o    ps7/SDIO0_CMD_I   wifi/sdio_cmd_i
    ps7/SDIO0_CMD_T   wifi/sdio_cmd_t    ps7/SDIO0_DATA_O  wifi/sdio_data_o
    ps7/SDIO0_DATA_I  wifi/sdio_data_i   ps7/SDIO0_DATA_T  wifi/sdio_data_t
    ps7/SDIO0_CDN     wifi/sdio_cdn      ps7/SDIO0_WP      wifi/sdio_wp
    ps7/GPIO_O        wifi/gpio_o        ps7/GPIO_T        wifi/gpio_t
    ps7/GPIO_I        wifi/gpio_i
    bt_uart/sout      wifi/uart_sout     bt_uart/sin       wifi/uart_sin
    bt_uart/rtsn      wifi/uart_rtsn     bt_uart/ctsn      wifi/uart_ctsn
} { connect_bd_net [get_bd_pins $a] [get_bd_pins $b] }
foreach {p d w} {WL_SDIO_CLK O 1  WL_SDIO_CMD IO 1  WL_SDIO_DAT IO 4  WL_REG_ON O 1  WL_HOST_WAKE I 1
                 BT_REG_ON O 1  BT_HOST_WAKE I 1  BT_RXD_IN O 1  BT_TXD_OUT I 1  BT_CTS_IN_N O 1  BT_RTS_OUT_N I 1} {
    if {$w > 1} { create_bd_port -dir $d -from [expr {$w-1}] -to 0 $p } else { create_bd_port -dir $d $p }
    connect_bd_net [get_bd_ports $p] [get_bd_pins wifi/$p]
}

connect_bd_net [get_bd_pins wifi/dbg] [get_bd_pins axi_gpio_8/gpio_io_i]

# ---- the register ----
create_bd_cell -type module -reference reg16_core reg16
connect_bd_net [get_bd_pins ps7/FCLK_CLK0]     [get_bd_pins reg16/clk]
connect_bd_net [get_bd_pins axi_gpio_reg/gpio_io_o]  [get_bd_pins reg16/cmd]
connect_bd_net [get_bd_pins axi_gpio_reg/gpio2_io_i] [get_bd_pins reg16/status]

validate_bd_design
save_bd_design
set bdfile [get_files $bd.bd]
generate_target all $bdfile
add_files -norecurse [make_wrapper -files $bdfile -top]
set_property top ${bd}_wrapper [current_fileset]
update_compile_order -fileset sources_1

# ---- synthesis, implementation, bitstream (+ .bin for /dev/xdevcfg) ----
set_property STEPS.WRITE_BITSTREAM.ARGS.BIN_FILE true [get_runs impl_1]
launch_runs synth_1 -jobs 4
wait_on_run synth_1
if {[get_property PROGRESS [get_runs synth_1]] ne "100%"} { error "synthesis failed" }
# a tristate turned into logic (Synth 8-5799) means a pin is silently not bidirectional: stop
foreach log [glob -nocomplain $here/build/$proj.runs/*/runme.log] {
    set f [open $log]; set t [read $f]; close $f
    if {[string match "*Synth 8-5799*" $t]} { error "tristate converted to logic in $log" }
}
launch_runs impl_1 -to_step write_bitstream -jobs 4
wait_on_run impl_1
if {[get_property PROGRESS [get_runs impl_1]] ne "100%"} { error "implementation failed" }

foreach ext {bit bin} {
    set f [lindex [glob $here/build/$proj.runs/impl_1/*.$ext] 0]
    file copy -force $f $here/out/$proj.$ext
}
open_run impl_1
report_utilization -file $here/out/utilization.txt
report_timing_summary -file $here/out/timing.txt
report_io -file $here/out/io.txt
puts "DONE: $here/out/$proj.bin"
