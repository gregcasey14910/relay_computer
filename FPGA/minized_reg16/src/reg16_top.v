// reg16_top.v - one 16-bit relay-computer register in the MiniZed PL, on I2C.
//
// I2C slave address 0x40 (shield SDA = F15, SCL = G15). The ESP32 is the only master.
//
// Write 3 bytes: op, lo, hi   (the op runs when the 3rd byte arrives)
//   op 0 : R = 0                     (clear)
//   op 1 : R = {hi, lo}              (A-bus write, A_2_R)
//   op 2 : R[7:0]  = lo              (D-bus to low byte,  D_2_RL)
//   op 3 : R[15:8] = lo              (D-bus to high byte, D_2_RH)
//   other: ignored
// Read: byte 0 = R[7:0], byte 1 = R[15:8], byte 2 = ID 0xA5, then 0xFF.
// A read can start with no write first; it always begins at byte 0.
//
// LEDs: green = heartbeat (the PL clock runs), red = I2C activity (stretched).
`timescale 1ns / 1ps

module reg16_top #(
    parameter [6:0] I2C_ADDR = 7'h40,
    parameter [7:0] ID       = 8'hA5
) (
    input  wire clk,          // FCLK_CLK0 from the PS, 50 MHz
    input  wire scl,
    inout  wire sda,
    output wire led_g,
    output wire led_r
);
    wire       sda_low, sda_in, wr_stb, stop, busy;
    wire [7:0] wr_idx, wr_data, rd_idx;
    reg  [7:0] rd_data;

    // open drain, with an explicit IOBUF: an inferred "? 1'b0 : 1'bz" is turned into plain logic
    // when Vivado synthesizes a block-design module out of context (Synth 8-5799)
    IOBUF sda_buf (.I(1'b0), .T(~sda_low), .O(sda_in), .IO(sda));

    i2c_slave #(.ADDR(I2C_ADDR)) u_i2c (
        .clk(clk), .scl_in(scl), .sda_in(sda_in), .sda_low(sda_low),
        .wr_stb(wr_stb), .wr_idx(wr_idx), .wr_data(wr_data),
        .rd_idx(rd_idx), .rd_data(rd_data), .stop(stop), .busy(busy)
    );

    // ---- the register and its input muxes ----
    reg [15:0] R = 16'h0000;
    reg [7:0]  op = 8'd0, lo = 8'd0;

    always @(posedge clk) begin
        if (wr_stb) begin
            case (wr_idx)
                8'd0: op <= wr_data;
                8'd1: lo <= wr_data;
                8'd2:
                    case (op)
                        8'd0: R <= 16'h0000;
                        8'd1: R <= {wr_data, lo};
                        8'd2: R[7:0]  <= lo;
                        8'd3: R[15:8] <= lo;
                        default: ;
                    endcase
                default: ;
            endcase
        end
    end

    always @(*) begin
        case (rd_idx)
            8'd0:    rd_data = R[7:0];
            8'd1:    rd_data = R[15:8];
            8'd2:    rd_data = ID;
            default: rd_data = 8'hFF;
        endcase
    end

    // ---- LEDs ----
    reg [24:0] hb = 25'd0;
    reg [21:0] act = 22'd0;            // ~84 ms at 50 MHz
    always @(posedge clk) begin
        hb <= hb + 25'd1;
        if (busy)            act <= {22{1'b1}};
        else if (act != 0)   act <= act - 22'd1;
    end
    assign led_g = hb[24];
    assign led_r = (act != 0);
endmodule
