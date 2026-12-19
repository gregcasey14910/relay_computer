// tb_reg16.v - testbench: an I2C master drives reg16_top through every op and reads back.
// Run with Vivado's xsim (see sim.bat) or Icarus Verilog:
//   iverilog -o tb src/tb_reg16.v src/reg16_top.v src/i2c_slave.v && vvp tb
`timescale 1ns / 1ps

module tb_reg16;
    reg clk = 0;
    always #10 clk = ~clk;                 // 50 MHz

    tri1 sda;                              // pull-ups
    tri1 scl;
    reg  m_sda_low = 0, m_scl_low = 0;
    assign sda = m_sda_low ? 1'b0 : 1'bz;
    assign scl = m_scl_low ? 1'b0 : 1'bz;

    wire led_g, led_r;
    reg16_top dut (.clk(clk), .scl(scl), .sda(sda), .led_g(led_g), .led_r(led_r));

    localparam T = 1250;                   // quarter of a 400 kHz bit... half-period 1.25 us
    integer errors = 0;

    task i2c_start;  begin
        m_sda_low = 0; m_scl_low = 0; #T;
        m_sda_low = 1; #T;                 // SDA falls while SCL high
        m_scl_low = 1; #T;
    end endtask

    task i2c_stop; begin
        m_sda_low = 1; #T;
        m_scl_low = 0; #T;
        m_sda_low = 0; #T;                 // SDA rises while SCL high
    end endtask

    task i2c_wbyte(input [7:0] b, output ack); integer i; begin
        for (i = 7; i >= 0; i = i - 1) begin
            m_sda_low = ~b[i]; #T;
            m_scl_low = 0; #T;
            m_scl_low = 1; #T;
        end
        m_sda_low = 0; #T;                 // release for ACK
        m_scl_low = 0; #(T/2);
        ack = ~sda; #(T/2);
        m_scl_low = 1; #T;
    end endtask

    task i2c_rbyte(input do_ack, output [7:0] b); integer i; begin
        m_sda_low = 0;
        for (i = 7; i >= 0; i = i - 1) begin
            #T; m_scl_low = 0; #(T/2);
            b[i] = sda; #(T/2);
            m_scl_low = 1;
        end
        m_sda_low = do_ack; #T;            // ACK = pull low
        m_scl_low = 0; #T;
        m_scl_low = 1; #T;
        m_sda_low = 0;
    end endtask

    task write3(input [7:0] op, input [7:0] lo, input [7:0] hi); reg a; begin
        i2c_start;
        i2c_wbyte({7'h40, 1'b0}, a); if (!a) begin $display("FAIL: no ACK on address (write)"); errors = errors + 1; end
        i2c_wbyte(op, a);            if (!a) begin $display("FAIL: no ACK on op");              errors = errors + 1; end
        i2c_wbyte(lo, a);            if (!a) begin $display("FAIL: no ACK on lo");              errors = errors + 1; end
        i2c_wbyte(hi, a);            if (!a) begin $display("FAIL: no ACK on hi");              errors = errors + 1; end
        i2c_stop;
    end endtask

    task read3(output [15:0] r, output [7:0] id); reg a; reg [7:0] b0, b1; begin
        i2c_start;
        i2c_wbyte({7'h40, 1'b1}, a); if (!a) begin $display("FAIL: no ACK on address (read)"); errors = errors + 1; end
        i2c_rbyte(1, b0);
        i2c_rbyte(1, b1);
        i2c_rbyte(0, id);            // NACK the last byte
        i2c_stop;
        r = {b1, b0};
    end endtask

    task expect(input [15:0] want, input [127:0] what); reg [15:0] r; reg [7:0] id; begin
        read3(r, id);
        if (r !== want || id !== 8'hA5) begin
            $display("FAIL %0s: R=%h (want %h) id=%h", what, r, want, id); errors = errors + 1;
        end else
            $display("ok   %0s: R=%h", what, r);
    end endtask

    reg a;
    initial begin
        #(5*T);
        expect(16'h0000, "power-up");
        write3(8'd1, 8'h5A, 8'hA5);  expect(16'hA55A, "op1 A-bus");
        write3(8'd2, 8'h3C, 8'h00);  expect(16'hA53C, "op2 D low");
        write3(8'd3, 8'hC3, 8'h00);  expect(16'hC33C, "op3 D high");
        write3(8'd9, 8'h11, 8'h22);  expect(16'hC33C, "op9 ignored");
        write3(8'd0, 8'h00, 8'h00);  expect(16'h0000, "op0 clear");

        // another address must be ignored (no ACK)
        i2c_start; i2c_wbyte({7'h21, 1'b0}, a); i2c_stop;
        if (a) begin $display("FAIL: ACKed address 0x21"); errors = errors + 1; end
        else $display("ok   ignores address 0x21");

        if (errors == 0) $display("ALL PASSED");
        else             $display("%0d FAILURES", errors);
        $finish;
    end
endmodule
