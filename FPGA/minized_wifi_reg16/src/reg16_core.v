// reg16_core.v - the 16-bit relay-computer register R as a datapath, driven from Linux through an
// AXI GPIO.
//
//   ABUS in [15:0] --+--[15:8]--> MUX hi --> R[15:8] --+--> R_2_A gate ---------> ABUS out [15:0]
//                    +--[7:0]---> MUX lo --> R[7:0]  --+
//   DBUS in [7:0] ---+----------> MUX hi             |  +--> DBUS sel (RL / RH) -> DBUS out [7:0]
//                    +----------> MUX lo             |
//                       (each MUX's 3rd input is its own R byte: hold)
//
// The bus inputs are what the ESP32 sends (by radio -> mzreg -> cmd). The input muxes choose what
// R loads; R loads only on a strobe. The output selectors put R (all 16 bits) on ABUS out, or one
// byte of R on DBUS out, for as long as that select is on. A bus nobody drives reads 0.
//
// cmd (AXI GPIO channel 1, written by mzreg):
//   [15:0]  ABUS in      [23:16] DBUS in
//   [29:24] selects, one bit per relay-board control line:
//           [24] A_2_R   ABUS in       -> R[15:0]     (load, on the strobe)
//           [25] D_2_RL  DBUS in       -> R[7:0]      (load, on the strobe)
//           [26] D_2_RH  DBUS in       -> R[15:8]     (load, on the strobe)
//           [27] R_2_A   R[15:0]       -> ABUS out    (drive, while set)
//           [28] RL_2_D  R[7:0]        -> DBUS out    (drive, while set)
//           [29] RH_2_D  R[15:8]       -> DBUS out    (drive, while set)
//   [30] status page     [31] strobe: each change is one load clock and counts one op
// Load priority if more than one load select is set: A_2_R wins. RL_2_D and RH_2_D together
// OR onto DBUS out, as two sets of relay contacts on one bus would.
//
// status (AXI GPIO channel 2, read by mzreg), chosen by cmd[30] (no strobe needed):
//   page 0: [15:0] R         [23:16] ID 0xA5                  [31:24] count of strobes (wraps)
//   page 1: [15:0] ABUS out  [21:16] selects now  [23:22] 0   [31:24] DBUS out
// cmd and the AXI GPIO run on the same clock (FCLK0), so no synchroniser is needed.
`timescale 1ns / 1ps

module reg16_core (
    input  wire        clk,
    input  wire [31:0] cmd,
    output wire [31:0] status
);
    wire [15:0] abus_in = cmd[15:0];
    wire [7:0]  dbus_in = cmd[23:16];
    wire a_2_r  = cmd[24], d_2_rl = cmd[25], d_2_rh = cmd[26];
    wire r_2_a  = cmd[27], rl_2_d = cmd[28], rh_2_d = cmd[29];

    reg [15:0] r      = 16'h0000;
    reg [7:0]  count  = 8'd0;
    reg        strobe = 1'b0;

    // input muxes: what each byte of R loads (or holds)
    wire [7:0] mux_hi = a_2_r  ? abus_in[15:8] :
                        d_2_rh ? dbus_in       : r[15:8];
    wire [7:0] mux_lo = a_2_r  ? abus_in[7:0]  :
                        d_2_rl ? dbus_in       : r[7:0];

    always @(posedge clk) begin
        strobe <= cmd[31];
        if (cmd[31] != strobe) begin
            r     <= {mux_hi, mux_lo};
            count <= count + 8'd1;
        end
    end

    // output selectors: R onto the buses
    wire [15:0] abus_out = r_2_a ? r : 16'h0000;
    wire [7:0]  dbus_out = (rl_2_d ? r[7:0] : 8'h00) | (rh_2_d ? r[15:8] : 8'h00);

    assign status = cmd[30] ? {dbus_out, 2'b00, cmd[29:24], abus_out}
                            : {count, 8'hA5, r};
endmodule
