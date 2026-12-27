// tb_j_reg.v - reg16_core as the relay computer's J register (Type 5). No new logic is needed:
//   LJ1 = D_2_RH (J high byte from the data bus)   LJ2 = D_2_RL (J low byte)   SEJ = R_2_A (J onto the address bus)
//   cd sim;  xvlog ../src/reg16_core.v tb_j_reg.v;  xelab tb_j_reg -s tbj;  xsim tbj -R
`timescale 1ns / 1ps

module tb_j_reg;
    reg clk = 0;
    always #5 clk = ~clk;

    reg  [31:0] cmd = 0;
    wire [31:0] status;
    reg16_core dut (.clk(clk), .cmd(cmd), .status(status));

    localparam LJ2 = 6'b000010, LJ1 = 6'b000100, SEJ = 6'b001000;

    integer fails = 0, checks = 0, i;
    reg strobe = 0;
    reg [15:0] j = 0;                       // what J must hold

    // one bus cycle; the address bus carries a decoy that J must ignore. twice = 1: the same message sent again
    task cycle(input [5:0] sel, input [7:0] d, input twice);
        begin
            repeat (twice ? 2 : 1) begin
                strobe = ~strobe;
                @(negedge clk) cmd = {strobe, 1'b0, sel, d, 16'hFFFF ^ j};
                repeat (3) @(negedge clk);
            end
            if (sel == LJ1) j[15:8] = d;
            if (sel == LJ2) j[7:0]  = d;
            check(sel == SEJ ? j : 16'h0000);
        end
    endtask

    task check(input [15:0] abus);          // J, the address bus, and J never on the data bus
        reg [31:0] p0, p1;
        begin
            cmd[30] = 0; #1 p0 = status;
            cmd[30] = 1; #1 p1 = status;
            cmd[30] = 0;
            checks = checks + 1;
            if (p0[15:0] !== j || p1[15:0] !== abus || p1[31:24] !== 8'h00) begin
                fails = fails + 1;
                if (fails < 10) $display("FAIL J=%h ABUS=%h DBUS=%h, want J=%h ABUS=%h", p0[15:0], p1[15:0], p1[31:24], j, abus);
            end
        end
    endtask

    task goto_j(input [15:0] target, input twice);   // GOTO with d = 1: high byte, low byte, then J to the PC
        begin
            cycle(LJ1, target[15:8], twice);
            cycle(LJ2, target[7:0],  twice);
            cycle(SEJ, 8'hFF, twice);
            cycle(6'd0, 8'hFF, 0);                   // nobody selects J: it holds and leaves the bus
        end
    endtask

    initial begin
        repeat (2) @(negedge clk);
        check(16'h0000);
        for (i = 0; i < 256; i = i + 1) goto_j({i[7:0], ~i[7:0]}, 0);     // every value in both bytes
        for (i = 0; i < 16;  i = i + 1) goto_j(16'h0001 << i, 0);         // every bit alone
        for (i = 0; i < 2000; i = i + 1) goto_j($random, i[0]);           // half of them with repeated messages
        if (fails == 0) $display("ALL PASSED (%0d checks)", checks);
        else            $display("%0d of %0d checks FAILED", fails, checks);
        $finish;
    end
endmodule
