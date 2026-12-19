# program.tcl - load the reg16 I2C register design into the MiniZed over JTAG (USB cable, COM23's twin channel).
#
# Boot switch on J (JTAG), then reset or power-cycle the board. Then:
#   cd FPGA\minized_reg16
#   D:\Xilinx\Vitis\2021.1\bin\xsct.bat program.tcl
#
# Steps: initialise the PS (this starts FCLK_CLK0, the PL clock), then load the bitstream.
# Nothing is written to flash: a power-cycle with the switch on F boots Linux as before.

set here [file normalize [file dirname [info script]]]

connect
puts "JTAG targets:"
puts [targets]

targets -set -nocase -filter {name =~ "APU*"}
rst -system
after 1000

targets -set -nocase -filter {name =~ "ARM*#0"}
catch {stop}          ;# core must be halted for ps7_init register writes
after 200
source $here/out/ps7_init.tcl
ps7_init
ps7_post_config

fpga -file $here/out/minized_reg16.bit
puts "Loaded. Green LED = heartbeat; red LED flashes on I2C traffic to address 0x40."
disconnect
