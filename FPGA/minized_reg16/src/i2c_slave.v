// i2c_slave.v - small I2C slave (7-bit address), oversampled by the system clock.
//
// The FPGA clock must be at least ~20x SCL (50 MHz vs 400 kHz is plenty).
// Byte-level interface:
//   wr_stb/wr_idx/wr_data : one pulse per byte the master writes (idx 0,1,2... from START)
//   rd_idx -> rd_data     : parent supplies the byte for read index rd_idx (0,1,2... from START)
//   stop                  : one pulse at a STOP condition
//   busy                  : high while this slave is addressed
// sda_low = 1 means "pull SDA low"; the top level makes the open-drain pad.
`timescale 1ns / 1ps

module i2c_slave #(
    parameter [6:0] ADDR = 7'h40
) (
    input  wire       clk,
    input  wire       scl_in,
    input  wire       sda_in,
    output reg        sda_low,
    output reg        wr_stb,
    output reg  [7:0] wr_idx,
    output reg  [7:0] wr_data,
    output reg  [7:0] rd_idx,
    input  wire [7:0] rd_data,
    output reg        stop,
    output wire       busy
);
    // ---- synchronise and de-glitch SCL / SDA (3 equal samples in a row) ----
    reg [2:0] scl_sh = 3'b111, sda_sh = 3'b111;
    reg       scl = 1'b1, sda = 1'b1, scl_d = 1'b1, sda_d = 1'b1;
    reg [1:0] scl_m = 2'b11, sda_m = 2'b11;   // metastability flops

    always @(posedge clk) begin
        scl_m  <= {scl_m[0], scl_in};
        sda_m  <= {sda_m[0], sda_in};
        scl_sh <= {scl_sh[1:0], scl_m[1]};
        sda_sh <= {sda_sh[1:0], sda_m[1]};
        if (scl_sh == 3'b111) scl <= 1'b1; else if (scl_sh == 3'b000) scl <= 1'b0;
        if (sda_sh == 3'b111) sda <= 1'b1; else if (sda_sh == 3'b000) sda <= 1'b0;
        scl_d <= scl;
        sda_d <= sda;
    end

    wire scl_rise = scl & ~scl_d;
    wire scl_fall = ~scl & scl_d;
    wire start_c  = scl & scl_d & sda_d & ~sda;   // SDA falls while SCL high
    wire stop_c   = scl & scl_d & ~sda_d & sda;   // SDA rises while SCL high

    localparam S_IDLE = 3'd0, S_ADDR = 3'd1, S_AACK = 3'd2, S_WDAT = 3'd3,
               S_WACK = 3'd4, S_RDAT = 3'd5, S_RACK = 3'd6;

    reg [2:0] state = S_IDLE;
    reg [3:0] bitcnt = 4'd0;
    reg [7:0] shreg = 8'd0;
    reg [7:0] txbyte = 8'hFF;
    reg       rw = 1'b0;
    reg       mack = 1'b0;           // master ACKed the byte we sent

    assign busy = (state != S_IDLE) && (state != S_ADDR);

    initial begin
        sda_low = 1'b0; wr_stb = 1'b0; wr_idx = 8'd0; wr_data = 8'd0;
        rd_idx = 8'd0; stop = 1'b0;
    end

    always @(posedge clk) begin
        wr_stb <= 1'b0;
        stop   <= 1'b0;

        if (start_c) begin                       // START or repeated START
            state   <= S_ADDR;
            bitcnt  <= 4'd0;
            sda_low <= 1'b0;
            wr_idx  <= 8'd0;
            rd_idx  <= 8'd0;
        end else if (stop_c) begin
            state   <= S_IDLE;
            sda_low <= 1'b0;
            stop    <= (state != S_IDLE);
        end else if (scl_rise) begin             // master's data is valid: sample
            case (state)
                S_ADDR, S_WDAT: begin
                    shreg  <= {shreg[6:0], sda};
                    bitcnt <= bitcnt + 4'd1;
                end
                S_RDAT: bitcnt <= bitcnt + 4'd1;
                S_RACK: mack   <= ~sda;          // 0 = ACK, 1 = NACK
                default: ;
            endcase
        end else if (scl_fall) begin             // SCL low: we may change SDA
            case (state)
                S_ADDR:
                    if (bitcnt == 4'd8) begin
                        if (shreg[7:1] == ADDR) begin
                            rw      <= shreg[0];
                            sda_low <= 1'b1;     // ACK the address
                            state   <= S_AACK;
                        end else
                            state <= S_IDLE;     // not us
                    end
                S_AACK: begin
                    bitcnt <= 4'd0;
                    if (rw) begin
                        txbyte  <= rd_data;      // rd_idx is 0 here
                        sda_low <= ~rd_data[7];
                        state   <= S_RDAT;
                    end else begin
                        sda_low <= 1'b0;
                        state   <= S_WDAT;
                    end
                end
                S_WDAT:
                    if (bitcnt == 4'd8) begin
                        wr_data <= shreg;
                        wr_stb  <= 1'b1;
                        sda_low <= 1'b1;         // ACK the byte
                        state   <= S_WACK;
                    end
                S_WACK: begin
                    sda_low <= 1'b0;
                    wr_idx  <= wr_idx + 8'd1;
                    bitcnt  <= 4'd0;
                    state   <= S_WDAT;
                end
                S_RDAT:
                    if (bitcnt == 4'd8) begin
                        sda_low <= 1'b0;         // let the master ACK/NACK
                        rd_idx  <= rd_idx + 8'd1;
                        state   <= S_RACK;
                    end else
                        sda_low <= ~txbyte[3'd7 - bitcnt[2:0]];
                S_RACK:
                    if (mack) begin              // master wants another byte
                        txbyte  <= rd_data;      // rd_idx already advanced
                        sda_low <= ~rd_data[7];
                        bitcnt  <= 4'd0;
                        state   <= S_RDAT;
                    end else
                        state <= S_IDLE;         // NACK: done, wait for STOP
                default: ;
            endcase
        end
    end
endmodule
