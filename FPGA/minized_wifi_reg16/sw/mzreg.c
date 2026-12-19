// mzreg.c - MiniZed helper for the Wi-Fi register test.
//
//   mzreg peek ADDR            read a 32-bit register (hex address)
//   mzreg poke ADDR VALUE      write a 32-bit register
//   mzreg serve [PORT] [-v]    UDP server for the ESP32 (default port 5016)
//                              -v logs every packet; without it: the first 5, every 100th, every error.
//                              A stats line (rate, errors, R as bits) prints every 10 s either way.
//
// The 16-bit register R lives in the FPGA (src/reg16_core.v), behind an AXI GPIO at 0x41230000:
//   +0x0 (channel 1, out): [15:0] ABUS in, [23:16] DBUS in, [29:24] selects, [30] status page,
//                          [31] strobe (toggle = one load clock)
//   +0x8 (channel 2, in) : page 0: [15:0] R, [23:16] ID 0xA5, [31:24] count of strobes
//                          page 1: [15:0] ABUS out, [21:16] selects, [31:24] DBUS out
// selects (one bit per relay-board control line):
//   bit 0 A_2_R   ABUS in -> R          bit 3 R_2_A   R -> ABUS out
//   bit 1 D_2_RL  DBUS in -> R[7:0]     bit 4 RL_2_D  R[7:0]  -> DBUS out
//   bit 2 D_2_RH  DBUS in -> R[15:8]    bit 5 RH_2_D  R[15:8] -> DBUS out
//
// UDP request  (5 bytes):  seq, selects, ABUS in lo, ABUS in hi, DBUS in    selects 0xFF = read only
// UDP reply    (13 bytes): seq, R lo, R hi, ID, count, status (0 ok, 1 bad selects, 2 timeout),
//                          ABUS out lo, ABUS out hi, DBUS out, selects,
//                          echo: ABUS in lo, ABUS in hi, DBUS in   (so the sender can check its request)
// The first 10 bytes are the same as before, so older clients still work.
//
// The green PL LED (AXI GPIO 0x41200000 channel 1) toggles on every packet; red lights on an error.
//
// Build (PC):  arm-linux-gnueabihf-gcc -O2 -static -o mzreg mzreg.c
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <fcntl.h>
#include <unistd.h>
#include <time.h>
#include <sys/mman.h>
#include <sys/select.h>
#include <signal.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>

#define REG16_BASE 0x41230000u
#define LED_BASE   0x41200000u

static int memfd = -1;

static void on_sigbus(int sig)
{
    (void)sig;
    static const char m[] = "mzreg: bus error - nothing answers at that address. "
                            "Is the minized_wifi_reg16 bitstream loaded? (The factory image has no 0x41230000.)\n";
    write(2, m, sizeof m - 1);
    _exit(3);
}

static volatile uint32_t *map(uint32_t addr)
{
    if (memfd < 0) {
        memfd = open("/dev/mem", O_RDWR | O_SYNC);
        if (memfd < 0) { perror("/dev/mem"); exit(1); }
    }
    uint32_t page = addr & ~0xFFFu;
    void *p = mmap(NULL, 0x1000, PROT_READ | PROT_WRITE, MAP_SHARED, memfd, page);
    if (p == MAP_FAILED) { perror("mmap"); exit(1); }
    return (volatile uint32_t *)((char *)p + (addr - page));
}

static double now_ms(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1000.0 + t.tv_nsec / 1e6;
}

static void stamp(void)
{
    time_t t = time(NULL);
    struct tm *tm = localtime(&t);
    printf("%02d:%02d:%02d ", tm->tm_hour, tm->tm_min, tm->tm_sec);
}

static const char *selname(uint8_t sel)   // "A_2_R" or "D_2_RH+R_2_A" etc.
{
    static const char *n[6] = {"A_2_R", "D_2_RL", "D_2_RH", "R_2_A", "RL_2_D", "RH_2_D"};
    static char b[48];
    if (sel == 0xFF) return "READ";
    if (sel & 0xC0) return "??";
    if (!sel) return "none";
    b[0] = 0;
    for (int i = 0; i < 6; i++)
        if (sel >> i & 1) { if (b[0]) strcat(b, "+"); strcat(b, n[i]); }
    return b;
}

#define PAGE1 0x40000000u

static const char *bits(uint16_t r)   // R15 at the left, a space every 4 bits
{
    static char b[64];
    char *p = b;
    for (int i = 15; i >= 0; i--) {
        const char *c = (r >> i) & 1 ? "\xE2\x97\x8F" : "\xE2\x97\x8B";   // UTF-8 filled / open circle
        while (*c) *p++ = *c++;
        if (i % 4 == 0 && i) *p++ = ' ';
    }
    *p = 0;
    return b;
}

static int serve(int port, int verbose)
{
    volatile uint32_t *reg = map(REG16_BASE);   // [0] cmd, [2] status
    volatile uint32_t *led = map(LED_BASE);     // [0] green, [2] red

    reg[0] = reg[0] & ~PAGE1;                   // status page 0 (R, ID, count)
    uint32_t st = reg[2], bus;
    if (((st >> 16) & 0xFF) != 0xA5) {
        fprintf(stderr, "no reg16 block at 0x%08X (read 0x%08X) - is the wifi_reg16 bitstream loaded?\n",
                REG16_BASE, st);
        return 1;
    }

    int s = socket(AF_INET, SOCK_DGRAM, 0);
    struct sockaddr_in me = { .sin_family = AF_INET, .sin_port = htons(port), .sin_addr.s_addr = INADDR_ANY };
    if (bind(s, (struct sockaddr *)&me, sizeof me) < 0) { perror("bind"); return 1; }
    setvbuf(stdout, NULL, _IOLBF, 0);
    stamp(); printf("mzreg: serving UDP port %d, R=%04X %s%s\n", port, st & 0xFFFF, bits(st & 0xFFFF),
                    verbose ? "  (verbose)" : "");

    uint32_t strobe = reg[0] & 0x80000000u;
    unsigned long n = 0, errs = 0, n_win = 0, err_win = 0;
    double win_start = now_ms(), worst = 0;
    int last_seq = -1;
    led[2] = 0;
    for (;;) {
        // wait for a packet, but wake every 10 s for the stats line
        double left = 10000 - (now_ms() - win_start);
        if (left <= 0) {
            st = reg[2];
            reg[0] = reg[0] | PAGE1; bus = reg[2]; reg[0] = reg[0] & ~PAGE1;
            stamp();
            printf("[stats] %lu pkts in 10 s (%.1f/s), errors %lu (total %lu), worst FPGA op %.3f ms, R=%04X Aout=%04X Dout=%02X%s\n",
                   n_win, n_win / 10.0, err_win, errs, worst, st & 0xFFFF, bus & 0xFFFF, bus >> 24,
                   n_win ? "" : "  <-- no traffic");
            n_win = err_win = 0; worst = 0; win_start = now_ms();
            continue;
        }
        fd_set rf; FD_ZERO(&rf); FD_SET(s, &rf);
        struct timeval tv = { (long)(left / 1000), (long)((long)left % 1000) * 1000 };
        if (select(s + 1, &rf, NULL, NULL, &tv) <= 0) continue;

        uint8_t in[16], out[13];
        struct sockaddr_in from; socklen_t fl = sizeof from;
        int len = recvfrom(s, in, sizeof in, 0, (struct sockaddr *)&from, &fl);
        if (len < 5) continue;
        uint8_t seq = in[0], sel = in[1], alo = in[2], ahi = in[3], din = in[4], status = 0;
        double t0 = now_ms();

        if (sel < 0x40) {
            uint8_t before = (reg[2] >> 24) & 0xFF;
            strobe ^= 0x80000000u;
            reg[0] = strobe | ((uint32_t)sel << 24) | ((uint32_t)din << 16) | ((uint32_t)ahi << 8) | alo;   // page 0
            // the PL runs the op within a few clocks; wait for the count to move
            int i;
            for (i = 0; i < 1000 && (((reg[2] >> 24) & 0xFF) == before); i++) ;
            if (i == 1000) status = 2;
        } else if (sel != 0xFF) {
            status = 1;
        }
        st = reg[2];
        reg[0] = reg[0] | PAGE1;        // same strobe, so no op runs: just shows page 1
        bus = reg[2];
        reg[0] = reg[0] & ~PAGE1;
        double dt = now_ms() - t0;
        if (dt > worst) worst = dt;
        out[0] = seq; out[1] = st & 0xFF; out[2] = (st >> 8) & 0xFF;
        out[3] = (st >> 16) & 0xFF; out[4] = (st >> 24) & 0xFF; out[5] = status;
        out[6] = bus & 0xFF; out[7] = (bus >> 8) & 0xFF; out[8] = bus >> 24; out[9] = (bus >> 16) & 0x3F;
        out[10] = alo; out[11] = ahi; out[12] = din;
        sendto(s, out, sizeof out, 0, (struct sockaddr *)&from, fl);

        n++; n_win++;
        led[0] = n & 1;                 // green toggles per packet
        if (status) { errs++; err_win++; led[2] = 1; }
        int gap = (last_seq >= 0 && seq != (uint8_t)(last_seq + 1));
        last_seq = seq;
        if (verbose || status || gap || n <= 5 || n % 100 == 0) {
            stamp();
            printf("#%lu %s seq=%u %-6s Ain=%02X%02X Din=%02X -> R=%04X Aout=%04X Dout=%02X  R %s  %s (%.3f ms)%s\n",
                   n, inet_ntoa(from.sin_addr), seq, selname(sel), ahi, alo, din,
                   st & 0xFFFF, bus & 0xFFFF, bus >> 24,
                   bits(st & 0xFFFF),
                   status == 0 ? "ok" : status == 1 ? "BAD SELECTS" : "FPGA TIMEOUT", dt,
                   gap ? "  <-- seq gap (packets lost on the way in)" : "");
        }
    }
}

int main(int argc, char **argv)
{
    signal(SIGBUS, on_sigbus);
    if (argc >= 3 && !strcmp(argv[1], "peek")) {
        uint32_t a = strtoul(argv[2], NULL, 16);
        printf("0x%08X: 0x%08X\n", a, *map(a));
        return 0;
    }
    if (argc >= 4 && !strcmp(argv[1], "poke")) {
        uint32_t a = strtoul(argv[2], NULL, 16), v = strtoul(argv[3], NULL, 16);
        *map(a) = v;
        printf("0x%08X <- 0x%08X\n", a, v);
        return 0;
    }
    if (argc >= 2 && !strcmp(argv[1], "serve")) {
        int port = 5016, verbose = 0;
        for (int i = 2; i < argc; i++) {
            if (!strcmp(argv[i], "-v")) verbose = 1;
            else port = atoi(argv[i]);
        }
        return serve(port, verbose);
    }
    fprintf(stderr, "usage: mzreg peek ADDR | poke ADDR VALUE | serve [PORT] [-v]\n");
    return 2;
}
