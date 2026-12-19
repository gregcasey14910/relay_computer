# build.tcl - build the MiniZed reg16 (I2C register) design from scratch, no GUI clicking.
#
#   cd FPGA\minized_reg16
#   D:\Xilinx\Vivado\2021.1\bin\vivado.bat -mode batch -source build.tcl
#
# Output in out\ : minized_reg16.bit, minized_reg16.xsa, ps7_init.tcl
# The Vivado project itself goes in build\ (throw-away; delete it any time).

set here  [file normalize [file dirname [info script]]]
set proj  minized_reg16
set part  xc7z007sclg225-1
set bd    system

file delete -force $here/build
file mkdir $here/out
create_project $proj $here/build -part $part

# MiniZed board file (Avnet minized 1.4), if installed: gives the PS7 preset (DDR, MIO, clocks)
set bp [lindex [get_board_parts -quiet -latest_file_version *minized*] 0]
if {$bp ne ""} {
    set_property board_part $bp [current_project]
    puts "INFO: board part $bp"
} else {
    puts "WARNING: MiniZed board file not found - PS7 uses default settings (DDR will be wrong for Linux, fine here)"
}

add_files -norecurse [list $here/src/i2c_slave.v $here/src/reg16_top.v]
add_files -fileset constrs_1 -norecurse $here/src/minized_reg16.xdc
update_compile_order -fileset sources_1

# ---- block design: Zynq PS7 (gives the clock) + reg16_top as a module reference ----
create_bd_design $bd
set ps [create_bd_cell -type ip -vlnv xilinx.com:ip:processing_system7 ps7]
if {$bp ne ""} {
    apply_bd_automation -rule xilinx.com:bd_rule:processing_system7 \
        -config {make_external "FIXED_IO, DDR" apply_board_preset "1" Master "Disable" Slave "Disable"} $ps
} else {
    make_bd_intf_pins_external [get_bd_intf_pins ps7/DDR]
    make_bd_intf_pins_external [get_bd_intf_pins ps7/FIXED_IO]
}
# no AXI master needed (its clock pin would otherwise have to be wired); FCLK0 = 50 MHz
set_property -dict [list CONFIG.PCW_USE_M_AXI_GP0 {0} \
                         CONFIG.PCW_EN_CLK0_PORT {1} \
                         CONFIG.PCW_FPGA0_PERIPHERAL_FREQMHZ {50}] $ps

set bl [create_bd_cell -type module -reference reg16_top reg16_0]
connect_bd_net [get_bd_pins ps7/FCLK_CLK0] [get_bd_pins reg16_0/clk]
create_bd_port -dir I scl
create_bd_port -dir IO sda
create_bd_port -dir O led_g
create_bd_port -dir O led_r
connect_bd_net [get_bd_ports scl]   [get_bd_pins reg16_0/scl]
connect_bd_net [get_bd_ports sda]   [get_bd_pins reg16_0/sda]
connect_bd_net [get_bd_ports led_g] [get_bd_pins reg16_0/led_g]
connect_bd_net [get_bd_ports led_r] [get_bd_pins reg16_0/led_r]

validate_bd_design
save_bd_design

set bdfile [get_files $bd.bd]
generate_target all $bdfile
set wrapper [make_wrapper -files $bdfile -top]
add_files -norecurse $wrapper
set_property top ${bd}_wrapper [current_fileset]
update_compile_order -fileset sources_1

# ---- synthesis, implementation, bitstream ----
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

# ---- collect outputs ----
set bit [lindex [glob $here/build/$proj.runs/impl_1/*.bit] 0]
file copy -force $bit $here/out/$proj.bit
write_hw_platform -fixed -include_bit -force -file $here/out/$proj.xsa
set ps7init [lindex [glob -nocomplain $here/build/$proj.gen/sources_1/bd/$bd/ip/*/ps7_init.tcl] 0]
if {$ps7init ne ""} { file copy -force $ps7init $here/out/ps7_init.tcl }

open_run impl_1
report_utilization -file $here/out/utilization.txt
report_timing_summary -file $here/out/timing.txt
puts "DONE: $here/out/$proj.bit"
