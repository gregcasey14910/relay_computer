// wifi_io.v - pass the Zynq PS Wi-Fi/Bluetooth signals through the PL to the Murata 1DX module.
//
// On the MiniZed the Wi-Fi SDIO lines, WL_REG_ON and the Bluetooth UART are wired to PL pins,
// so every bitstream that should keep Linux Wi-Fi alive has to contain this. It is a Verilog copy
// of Avnet's wireless_mgr.vhd (hdl repo, IP/minized/hdl/vhdl):
//   PS SDIO0 (EMIO)  <-> WL_SDIO_CLK / CMD / DAT[3:0]
//   PS EMIO GPIO 0   ->  BT_REG_ON,  GPIO 1 <- BT_HOST_WAKE
//   PS EMIO GPIO 2   ->  WL_REG_ON,  GPIO 3 <- WL_HOST_WAKE   (Linux: gpio 56 = regulator "wlreg-on")
//   UART 16550 (0x43C00000) <-> Bluetooth UART
// sdio_*_t = 1 means the PS is not driving that line (IOBUF T input, active-high tristate).
`timescale 1ns / 1ps

module wifi_io (
    // PS7 SDIO0 over EMIO
    input  wire       sdio_clk,
    output wire       sdio_clk_fb,
    input  wire       sdio_cmd_o,
    output wire       sdio_cmd_i,
    input  wire       sdio_cmd_t,
    input  wire [3:0] sdio_data_o,
    output wire [3:0] sdio_data_i,
    input  wire [3:0] sdio_data_t,
    output wire       sdio_cdn,
    output wire       sdio_wp,
    // PS7 EMIO GPIO (4 bits, as in the factory image)
    input  wire [3:0] gpio_o,
    input  wire [3:0] gpio_t,
    output wire [3:0] gpio_i,
    // UART 16550 for Bluetooth
    input  wire       uart_sout,
    output wire       uart_sin,
    input  wire       uart_rtsn,
    output wire       uart_ctsn,
    // pins to the Murata module
    output wire       WL_SDIO_CLK,
    inout  wire       WL_SDIO_CMD,
    inout  wire [3:0] WL_SDIO_DAT,
    output wire       WL_REG_ON,
    input  wire       WL_HOST_WAKE,
    output wire       BT_REG_ON,
    input  wire       BT_HOST_WAKE,
    output wire       BT_RXD_IN,
    input  wire       BT_TXD_OUT,
    output wire       BT_CTS_IN_N,
    input  wire       BT_RTS_OUT_N,
    // debug: live pin states, read by Linux at 0x41220000 (mzreg peek 41220000)
    //   [3:0] DAT3..0 pins, [4] CMD pin, [5] WL_REG_ON value from the PS, [6] WL_REG_ON tristate
    //   (1 = not driven), [7] WL_HOST_WAKE
    output wire [7:0] dbg
);
    assign dbg = {WL_HOST_WAKE, gpio_t[2], gpio_o[2], sdio_cmd_i, sdio_data_i};
    assign WL_SDIO_CLK = sdio_clk;
    assign sdio_clk_fb = sdio_clk;      // feedback clock
    assign sdio_cdn    = 1'b0;          // card present
    assign sdio_wp     = 1'b0;          // not write protected

    // Explicit I/O buffers. Inferred tristates ("? 1'bz :") do NOT work here: Vivado synthesizes
    // block-design modules out of context and turns them into plain logic (Synth 8-5799), which
    // left the SDIO lines unconnected in the first build.
    IOBUF cmd_buf (.I(sdio_cmd_o), .O(sdio_cmd_i), .T(sdio_cmd_t), .IO(WL_SDIO_CMD));
    genvar i;
    generate
        for (i = 0; i < 4; i = i + 1) begin : dat
            IOBUF dat_buf (.I(sdio_data_o[i]), .O(sdio_data_i[i]), .T(sdio_data_t[i]), .IO(WL_SDIO_DAT[i]));
        end
    endgenerate

    // power enables: driven as plain outputs (Linux always sets these GPIOs to output)
    assign BT_REG_ON = gpio_o[0];
    assign WL_REG_ON = gpio_o[2];
    assign gpio_i    = {WL_HOST_WAKE, gpio_o[2], BT_HOST_WAKE, gpio_o[0]};

    assign BT_RXD_IN   = uart_sout;
    assign uart_sin    = BT_TXD_OUT;
    assign BT_CTS_IN_N = uart_rtsn;
    assign uart_ctsn   = BT_RTS_OUT_N;
endmodule
