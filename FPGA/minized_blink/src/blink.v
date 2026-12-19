// blink.v - first MiniZed PL design.
// clk comes from the Zynq PS (FCLK_CLK0, 50 MHz). It only runs after the PS has been
// initialised (ps7_init), so the LED stays dark until program.tcl has run.
//   led_g : blinks (proves the clock and the bitstream are alive)
//           PL SW selects the speed: about 1.5 Hz one way, about 6 Hz the other (proves an input works)
//   led_r : always off (it shares the bi-colour LED with green and would drown it)
`timescale 1ns / 1ps

module blink #(
    parameter integer CLK_HZ = 50_000_000
) (
    input  wire clk,
    input  wire sw,
    output wire led_g,
    output wire led_r
);
    // bit 24 of a 50 MHz counter toggles every 2^24 / 50e6 = 0.34 s
    reg [24:0] count = 25'd0;

    always @(posedge clk)
        count <= count + 25'd1;

    assign led_g = sw ? count[22] : count[24];
    assign led_r = 1'b0;
endmodule
