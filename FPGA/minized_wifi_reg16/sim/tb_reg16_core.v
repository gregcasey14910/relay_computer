// tb_reg16_core.v - checks the reg16_core datapath: input muxes, R, output selectors, both status pages.
//   cd sim;  xvlog ../src/reg16_core.v tb_reg16_core.v;  xelab tb_reg16_core -s tb;  xsim tb -R
`timescale 1ns / 1ps

module tb_reg16_core;
    reg clk = 0;
    always #5 clk = ~clk;

    reg  [31:0] cmd = 0;
    wire [31:0] status;
    reg16_core dut (.clk(clk), .cmd(cmd), .status(status));

    localparam A_2_R = 6'b000001, D_2_RL = 6'b000010, D_2_RH = 6'b000100,
               R_2_A = 6'b001000, RL_2_D = 6'b010000, RH_2_D = 6'b100000;

    integer fails = 0, checks = 0;
    reg strobe = 0;

    // one op: set the selects and both bus inputs, toggle the strobe
    task run(input [5:0] sel, input [15:0] a_in, input [7:0] d_in);
        begin
            strobe = ~strobe;
            @(negedge clk) cmd = {strobe, 1'b0, sel, d_in, a_in};
            repeat (3) @(negedge clk);
        end
    endtask

    task expect(input [15:0] r, input [15:0] a_out, input [7:0] d_out, input [7:0] count, input [8*24-1:0] what);
        reg [31:0] p0, p1;
        begin
            cmd[30] = 0; #1 p0 = status;
            cmd[30] = 1; #1 p1 = status;
            cmd[30] = 0;
            checks = checks + 1;
            if (p0 !== {count, 8'hA5, r} || p1 !== {d_out, 2'b00, cmd[29:24], a_out}) begin
                fails = fails + 1;
                $display("FAIL %0s: R=%h Aout=%h Dout=%h n=%0d  (want R=%h Aout=%h Dout=%h n=%0d)",
                         what, p0[15:0], p1[15:0], p1[31:24], p0[31:24], r, a_out, d_out, count);
            end else
                $display("ok   %0s: R=%h Aout=%h Dout=%h", what, r, a_out, d_out);
        end
    endtask

    initial begin
        repeat (2) @(negedge clk);
        expect(16'h0000, 16'h0000, 8'h00, 0, "reset");
        // the ESP32's round; the unselected inputs carry decoys that must be ignored
        run(A_2_R,  16'hA5A5, 8'hC3); expect(16'hA5A5, 16'h0000, 8'h00, 1, "A_2_R  A5A5 (D=C3 decoy)");
        run(D_2_RL, 16'h1234, 8'h5A); expect(16'hA55A, 16'h0000, 8'h00, 2, "D_2_RL 5A (A decoy)");
        run(RH_2_D, 16'hFFFF, 8'hFF); expect(16'hA55A, 16'h0000, 8'hA5, 3, "RH_2_D");
        run(RL_2_D, 16'hFFFF, 8'hFF); expect(16'hA55A, 16'h0000, 8'h5A, 4, "RL_2_D");
        run(D_2_RH, 16'h0F0F, 8'h5A); expect(16'h5A5A, 16'h0000, 8'h00, 5, "D_2_RH 5A (A decoy)");
        run(R_2_A,  16'hFFFF, 8'hFF); expect(16'h5A5A, 16'h5A5A, 8'h00, 6, "R_2_A");
        // no select: R holds whatever is on the inputs
        run(6'd0,   16'hFFFF, 8'hFF); expect(16'h5A5A, 16'h0000, 8'h00, 7, "no select holds");
        // both DBUS drivers OR together
        run(RL_2_D | RH_2_D, 0, 0);   expect(16'h5A5A, 16'h0000, 8'h5A, 8, "RL+RH OR");
        run(A_2_R,  16'h12C3, 0);     run(RL_2_D | RH_2_D, 0, 0);
                                      expect(16'h12C3, 16'h0000, 8'hD3, 10, "RL+RH OR 12|C3");
        // A_2_R wins over D_2_RL
        run(A_2_R | D_2_RL, 16'hBEEF, 8'h00); expect(16'hBEEF, 16'h0000, 8'h00, 11, "A_2_R beats D_2_RL");
        // load and drive in one op: R_2_A shows the new R
        run(D_2_RH | R_2_A, 0, 8'h77); expect(16'h77EF, 16'h77EF, 8'h00, 12, "D_2_RH + R_2_A");
        // outputs follow the select without a strobe
        @(negedge clk) cmd[29:24] = RH_2_D; #1;
        expect(16'h77EF, 16'h0000, 8'h77, 12, "select only, no strobe");
        if (fails == 0) $display("ALL PASSED (%0d checks)", checks);
        else            $display("%0d of %0d checks FAILED", fails, checks);
        $finish;
    end
endmodule
