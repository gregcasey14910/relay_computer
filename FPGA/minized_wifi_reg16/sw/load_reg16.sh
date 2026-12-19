#!/bin/sh
# load_reg16.sh - load the Wi-Fi register bitstream from the running factory Linux and bring Wi-Fi back.
# Run from the serial console (COM23): Wi-Fi, and so SSH, drops while the FPGA reloads.
#   sh /mnt/emmc/load_reg16.sh
# Undo: reboot (or power-cycle with the boot switch on F): the factory FPGA image comes back.
SD=/sys/bus/platform/drivers/sdhci-arasan
M=/tmp/mzreg
cp /mnt/emmc/mzreg $M; chmod +x $M
dmesg -n 1                                   # keep kernel messages off the console
echo "== stopping Wi-Fi and mzreg"
killall mzreg wpa_supplicant udhcpc 2>/dev/null
ifconfig wlan0 down 2>/dev/null
rmmod brcmfmac 2>/dev/null
echo e0100000.sdhci > $SD/unbind             # Wi-Fi SD controller only (the eMMC is e0101000)
echo "== loading minized_wifi_reg16.bin"
cat /mnt/emmc/minized_wifi_reg16.bin > /dev/xdevcfg || { echo "LOAD FAILED"; exit 1; }
echo "prog_done=$(cat /sys/devices/soc0/amba/f8007000.devcfg/prog_done)"
echo "== register block: $($M peek 41230008)  (expect 0x..A5....)"
echo "== power-cycling the Wi-Fi chip (WL_REG_ON = EMIO GPIO 2)"
$M poke E000A010 FFFB0000 >/dev/null; sleep 1
$M poke E000A010 FFFB0004 >/dev/null; sleep 1
echo e0100000.sdhci > $SD/bind; sleep 2
echo "Wi-Fi pins: $($M peek 41220000)  (bits 4..0 = CMD DAT3..0, want 1F when idle)"
ls /sys/bus/sdio/devices/
modprobe brcmfmac; sleep 3
sh /mnt/emmc/wifi.sh
echo "== starting mzreg serve (log in /tmp/mzreg.log)"
nohup $M serve > /tmp/mzreg.log 2>&1 &
sleep 1
cat /tmp/mzreg.log
echo "== done"
