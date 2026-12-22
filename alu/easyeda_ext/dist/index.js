var edaEsbuildExportName = (() => {
/*
 * ALU board Rev 2: EasyEDA Pro schematic builder. {"lib": {"MCP23017": ["C647352", "MCP23017-E/SP"], "LS181": ["C561300", "XD74LS181"], "HDR9": ["C492408", "PZ254V-11-09P"], "HDR4": ["C492403", "PZ254V-11-04P"], "IDC10": ["C9140", "IDC Box 2X5 2.54MM"], "R0_1206": ["C2907406", "FRC1206P000 TS"], "R10K": ["C119202", "MF1/8W-10KΩ±1% T"], "R1K": ["C119324", "MF1/4W-1KΩ±1% T"], "R330": ["C119313", "MF1/4W-330Ω±1% T"], "C100N": ["C254085", "CC1H104MC1FD3F6C10MF"], "C10U": ["C43798", "KF106M016B05RR0VH2FP0"], "LED": ["C87271", "333-2SURD/S530-A3"], "LED_Y": ["C124645", "333-2UYD/S530-A3"], "LED_G": ["C88163", "333-2SYGD/S530-E2"]}, "parts": [{"ref": "U2", "key": "MCP23017", "x": 800, "y": 3600, "rot": 0}, {"ref": "U4", "key": "MCP23017", "x": 1600, "y": 3600, "rot": 0}, {"ref": "U5", "key": "MCP23017", "x": 2400, "y": 3600, "rot": 0}, {"ref": "U9", "key": "LS181", "x": 800, "y": 2550, "rot": 0}, {"ref": "U8", "key": "LS181", "x": 1600, "y": 2550, "rot": 0}, {"ref": "H7", "key": "HDR9", "x": 1250, "y": 1700, "rot": 0}, {"ref": "H8", "key": "HDR9", "x": 1700, "y": 1700, "rot": 0}, {"ref": "H6", "key": "HDR9", "x": 800, "y": 1700, "rot": 0}, {"ref": "H9", "key": "HDR9", "x": 2150, "y": 1700, "rot": 0}, {"ref": "CON1", "key": "HDR4", "x": 2600, "y": 1700, "rot": 0}, {"ref": "P4", "key": "IDC10", "x": 3050, "y": 1700, "rot": 0}, {"ref": "R106", "key": "R0_1206", "x": 3500, "y": 1700, "rot": 0}, {"ref": "R1", "key": "R1K", "x": 500, "y": 1150, "rot": 90}, {"ref": "R2", "key": "R1K", "x": 700, "y": 1150, "rot": 90}, {"ref": "R3", "key": "R1K", "x": 900, "y": 1150, "rot": 90}, {"ref": "R4", "key": "R1K", "x": 1100, "y": 1150, "rot": 90}, {"ref": "R5", "key": "R1K", "x": 1300, "y": 1150, "rot": 90}, {"ref": "R6", "key": "R1K", "x": 1500, "y": 1150, "rot": 90}, {"ref": "R7", "key": "R1K", "x": 1700, "y": 1150, "rot": 90}, {"ref": "R8", "key": "R1K", "x": 1900, "y": 1150, "rot": 90}, {"ref": "R9", "key": "R1K", "x": 2100, "y": 1150, "rot": 90}, {"ref": "R26", "key": "R1K", "x": 2300, "y": 1150, "rot": 90}, {"ref": "R27", "key": "R1K", "x": 2500, "y": 1150, "rot": 90}, {"ref": "R28", "key": "R1K", "x": 2700, "y": 1150, "rot": 90}, {"ref": "R29", "key": "R1K", "x": 2900, "y": 1150, "rot": 90}, {"ref": "R30", "key": "R1K", "x": 3100, "y": 1150, "rot": 90}, {"ref": "R31", "key": "R1K", "x": 3300, "y": 1150, "rot": 90}, {"ref": "R32", "key": "R1K", "x": 3500, "y": 1150, "rot": 90}, {"ref": "R33", "key": "R1K", "x": 3700, "y": 1150, "rot": 90}, {"ref": "R34", "key": "R1K", "x": 3900, "y": 1150, "rot": 90}, {"ref": "R35", "key": "R1K", "x": 4100, "y": 1150, "rot": 90}, {"ref": "R36", "key": "R1K", "x": 4300, "y": 1150, "rot": 90}, {"ref": "R37", "key": "R1K", "x": 500, "y": 800, "rot": 90}, {"ref": "R38", "key": "R1K", "x": 700, "y": 800, "rot": 90}, {"ref": "R39", "key": "R1K", "x": 900, "y": 800, "rot": 90}, {"ref": "R40", "key": "R1K", "x": 1100, "y": 800, "rot": 90}, {"ref": "R41", "key": "R1K", "x": 1300, "y": 800, "rot": 90}, {"ref": "R42", "key": "R330", "x": 1500, "y": 800, "rot": 90}, {"ref": "R43", "key": "R330", "x": 1700, "y": 800, "rot": 90}, {"ref": "R44", "key": "R330", "x": 1900, "y": 800, "rot": 90}, {"ref": "R45", "key": "R330", "x": 2100, "y": 800, "rot": 90}, {"ref": "R46", "key": "R330", "x": 2300, "y": 800, "rot": 90}, {"ref": "R47", "key": "R330", "x": 2500, "y": 800, "rot": 90}, {"ref": "R51", "key": "R10K", "x": 2700, "y": 800, "rot": 90}, {"ref": "R52", "key": "R10K", "x": 2900, "y": 800, "rot": 90}, {"ref": "R54", "key": "R10K", "x": 3100, "y": 800, "rot": 90}, {"ref": "R55", "key": "R10K", "x": 3300, "y": 800, "rot": 90}, {"ref": "R57", "key": "R10K", "x": 3500, "y": 800, "rot": 90}, {"ref": "R58", "key": "R10K", "x": 3700, "y": 800, "rot": 90}, {"ref": "R59", "key": "R10K", "x": 3900, "y": 800, "rot": 90}, {"ref": "R60", "key": "R330", "x": 4100, "y": 800, "rot": 90}, {"ref": "R61", "key": "R330", "x": 4300, "y": 800, "rot": 90}, {"ref": "R62", "key": "R330", "x": 500, "y": 450, "rot": 90}, {"ref": "R63", "key": "R330", "x": 700, "y": 450, "rot": 90}, {"ref": "R64", "key": "R330", "x": 900, "y": 450, "rot": 90}, {"ref": "R65", "key": "R330", "x": 1100, "y": 450, "rot": 90}, {"ref": "R66", "key": "R1K", "x": 1300, "y": 450, "rot": 90}, {"ref": "R67", "key": "R1K", "x": 1500, "y": 450, "rot": 90}, {"ref": "R68", "key": "R1K", "x": 1700, "y": 450, "rot": 90}, {"ref": "R69", "key": "R1K", "x": 1900, "y": 450, "rot": 90}, {"ref": "R70", "key": "R1K", "x": 2100, "y": 450, "rot": 90}, {"ref": "R71", "key": "R1K", "x": 2300, "y": 450, "rot": 90}, {"ref": "R72", "key": "R1K", "x": 2500, "y": 450, "rot": 90}, {"ref": "R73", "key": "R1K", "x": 2700, "y": 450, "rot": 90}, {"ref": "LED1", "key": "LED", "x": 2900, "y": 450, "rot": 90}, {"ref": "LED2", "key": "LED", "x": 3100, "y": 450, "rot": 90}, {"ref": "LED3", "key": "LED", "x": 3300, "y": 450, "rot": 90}, {"ref": "LED4", "key": "LED", "x": 3500, "y": 450, "rot": 90}, {"ref": "LED5", "key": "LED", "x": 3700, "y": 450, "rot": 90}, {"ref": "LED6", "key": "LED", "x": 3900, "y": 450, "rot": 90}, {"ref": "LED7", "key": "LED", "x": 4100, "y": 450, "rot": 90}, {"ref": "LED8", "key": "LED", "x": 4300, "y": 450, "rot": 90}, {"ref": "LED9", "key": "LED", "x": 500, "y": 100, "rot": 90}, {"ref": "LED10", "key": "LED", "x": 700, "y": 100, "rot": 90}, {"ref": "LED11", "key": "LED", "x": 900, "y": 100, "rot": 90}, {"ref": "LED12", "key": "LED", "x": 1100, "y": 100, "rot": 90}, {"ref": "LED13", "key": "LED", "x": 1300, "y": 100, "rot": 90}, {"ref": "LED14", "key": "LED", "x": 1500, "y": 100, "rot": 90}, {"ref": "LED15", "key": "LED", "x": 1700, "y": 100, "rot": 90}, {"ref": "LED16", "key": "LED", "x": 1900, "y": 100, "rot": 90}, {"ref": "LED17", "key": "LED", "x": 2100, "y": 100, "rot": 90}, {"ref": "LED18", "key": "LED", "x": 2300, "y": 100, "rot": 90}, {"ref": "LED19", "key": "LED", "x": 2500, "y": 100, "rot": 90}, {"ref": "LED20", "key": "LED", "x": 2700, "y": 100, "rot": 90}, {"ref": "LED21", "key": "LED", "x": 2900, "y": 100, "rot": 90}, {"ref": "LED22", "key": "LED", "x": 3100, "y": 100, "rot": 90}, {"ref": "LED23", "key": "LED_Y", "x": 3300, "y": 100, "rot": 90}, {"ref": "LED24", "key": "LED_Y", "x": 3500, "y": 100, "rot": 90}, {"ref": "LED25", "key": "LED_Y", "x": 3700, "y": 100, "rot": 90}, {"ref": "LED26", "key": "LED_Y", "x": 3900, "y": 100, "rot": 90}, {"ref": "LED27", "key": "LED_Y", "x": 4100, "y": 100, "rot": 90}, {"ref": "LED28", "key": "LED_Y", "x": 4300, "y": 100, "rot": 90}, {"ref": "LED29", "key": "LED_G", "x": 500, "y": -250, "rot": 90}, {"ref": "LED30", "key": "LED_G", "x": 700, "y": -250, "rot": 90}, {"ref": "LED31", "key": "LED_G", "x": 900, "y": -250, "rot": 90}, {"ref": "LED32", "key": "LED_G", "x": 1100, "y": -250, "rot": 90}, {"ref": "LED33", "key": "LED_G", "x": 1300, "y": -250, "rot": 90}, {"ref": "LED34", "key": "LED_G", "x": 1500, "y": -250, "rot": 90}, {"ref": "LED35", "key": "LED_G", "x": 1700, "y": -250, "rot": 90}, {"ref": "LED36", "key": "LED_G", "x": 1900, "y": -250, "rot": 90}, {"ref": "C1", "key": "C10U", "x": 3950, "y": 1700, "rot": 0}, {"ref": "C2", "key": "C10U", "x": 4400, "y": 1700, "rot": 0}, {"ref": "C3", "key": "C100N", "x": 2100, "y": -250, "rot": 90}, {"ref": "C5", "key": "C100N", "x": 2300, "y": -250, "rot": 90}, {"ref": "C6", "key": "C100N", "x": 2500, "y": -250, "rot": 90}, {"ref": "C10", "key": "C100N", "x": 2700, "y": -250, "rot": 90}, {"ref": "C11", "key": "C100N", "x": 2900, "y": -250, "rot": 90}], "conn": [{"ref": "U2", "pin": "9", "net": "VDD"}, {"ref": "U2", "pin": "10", "net": "GND"}, {"ref": "U2", "pin": "12", "net": "SCL"}, {"ref": "U2", "pin": "13", "net": "SDA"}, {"ref": "U2", "pin": "15", "net": "GND"}, {"ref": "U2", "pin": "16", "net": "GND"}, {"ref": "U2", "pin": "17", "net": "GND"}, {"ref": "U2", "pin": "18", "net": "RST_U2"}, {"ref": "U2", "pin": "21", "net": "B0"}, {"ref": "U2", "pin": "22", "net": "B1"}, {"ref": "U2", "pin": "23", "net": "B2"}, {"ref": "U2", "pin": "24", "net": "B3"}, {"ref": "U2", "pin": "25", "net": "B4"}, {"ref": "U2", "pin": "26", "net": "B5"}, {"ref": "U2", "pin": "27", "net": "B6"}, {"ref": "U2", "pin": "28", "net": "B7"}, {"ref": "U2", "pin": "1", "net": "C0"}, {"ref": "U2", "pin": "2", "net": "C1"}, {"ref": "U2", "pin": "3", "net": "C2"}, {"ref": "U2", "pin": "4", "net": "C3"}, {"ref": "U2", "pin": "5", "net": "C4"}, {"ref": "U2", "pin": "6", "net": "C5"}, {"ref": "U2", "pin": "7", "net": "C6"}, {"ref": "U2", "pin": "8", "net": "C7"}, {"ref": "U4", "pin": "9", "net": "VDD"}, {"ref": "U4", "pin": "10", "net": "GND"}, {"ref": "U4", "pin": "12", "net": "SCL"}, {"ref": "U4", "pin": "13", "net": "SDA"}, {"ref": "U4", "pin": "15", "net": "GND"}, {"ref": "U4", "pin": "16", "net": "U4_A1"}, {"ref": "U4", "pin": "17", "net": "GND"}, {"ref": "U4", "pin": "18", "net": "RST_U4"}, {"ref": "U4", "pin": "21", "net": "S0"}, {"ref": "U4", "pin": "22", "net": "S1"}, {"ref": "U4", "pin": "23", "net": "S2"}, {"ref": "U4", "pin": "24", "net": "S3"}, {"ref": "U4", "pin": "25", "net": "M"}, {"ref": "U4", "pin": "26", "net": "CN"}, {"ref": "U4", "pin": "3", "net": "LED_CSR1"}, {"ref": "U4", "pin": "4", "net": "LED_CSR2"}, {"ref": "U4", "pin": "5", "net": "LED_CSR3"}, {"ref": "U4", "pin": "6", "net": "LED_CSR4"}, {"ref": "U4", "pin": "7", "net": "LED_CSR5"}, {"ref": "U4", "pin": "8", "net": "LED_CSR6"}, {"ref": "U5", "pin": "9", "net": "VDD"}, {"ref": "U5", "pin": "10", "net": "GND"}, {"ref": "U5", "pin": "12", "net": "SCL"}, {"ref": "U5", "pin": "13", "net": "SDA"}, {"ref": "U5", "pin": "15", "net": "U5_A0"}, {"ref": "U5", "pin": "16", "net": "U5_A1"}, {"ref": "U5", "pin": "17", "net": "GND"}, {"ref": "U5", "pin": "18", "net": "RST_U5"}, {"ref": "U5", "pin": "21", "net": "FM0"}, {"ref": "U5", "pin": "22", "net": "FM1"}, {"ref": "U5", "pin": "23", "net": "FM2"}, {"ref": "U5", "pin": "24", "net": "FM3"}, {"ref": "U5", "pin": "25", "net": "FM4"}, {"ref": "U5", "pin": "26", "net": "FM5"}, {"ref": "U5", "pin": "27", "net": "FM6"}, {"ref": "U5", "pin": "28", "net": "FM7"}, {"ref": "U5", "pin": "1", "net": "CN8M"}, {"ref": "U5", "pin": "2", "net": "AEQB"}, {"ref": "U9", "pin": "2", "net": "B0"}, {"ref": "U9", "pin": "23", "net": "B1"}, {"ref": "U9", "pin": "21", "net": "B2"}, {"ref": "U9", "pin": "19", "net": "B3"}, {"ref": "U9", "pin": "1", "net": "C0"}, {"ref": "U9", "pin": "22", "net": "C1"}, {"ref": "U9", "pin": "20", "net": "C2"}, {"ref": "U9", "pin": "18", "net": "C3"}, {"ref": "U9", "pin": "9", "net": "F0"}, {"ref": "U9", "pin": "10", "net": "F1"}, {"ref": "U9", "pin": "11", "net": "F2"}, {"ref": "U9", "pin": "13", "net": "F3"}, {"ref": "U9", "pin": "6", "net": "S0"}, {"ref": "U9", "pin": "5", "net": "S1"}, {"ref": "U9", "pin": "4", "net": "S2"}, {"ref": "U9", "pin": "3", "net": "S3"}, {"ref": "U9", "pin": "8", "net": "M"}, {"ref": "U9", "pin": "7", "net": "CN"}, {"ref": "U9", "pin": "16", "net": "CARRY4"}, {"ref": "U9", "pin": "14", "net": "AEQB"}, {"ref": "U9", "pin": "12", "net": "GND"}, {"ref": "U9", "pin": "24", "net": "+5V"}, {"ref": "U8", "pin": "2", "net": "B4"}, {"ref": "U8", "pin": "23", "net": "B5"}, {"ref": "U8", "pin": "21", "net": "B6"}, {"ref": "U8", "pin": "19", "net": "B7"}, {"ref": "U8", "pin": "1", "net": "C4"}, {"ref": "U8", "pin": "22", "net": "C5"}, {"ref": "U8", "pin": "20", "net": "C6"}, {"ref": "U8", "pin": "18", "net": "C7"}, {"ref": "U8", "pin": "9", "net": "F4"}, {"ref": "U8", "pin": "10", "net": "F5"}, {"ref": "U8", "pin": "11", "net": "F6"}, {"ref": "U8", "pin": "13", "net": "F7"}, {"ref": "U8", "pin": "6", "net": "S0"}, {"ref": "U8", "pin": "5", "net": "S1"}, {"ref": "U8", "pin": "4", "net": "S2"}, {"ref": "U8", "pin": "3", "net": "S3"}, {"ref": "U8", "pin": "8", "net": "M"}, {"ref": "U8", "pin": "7", "net": "CARRY4"}, {"ref": "U8", "pin": "16", "net": "CN8"}, {"ref": "U8", "pin": "14", "net": "AEQB"}, {"ref": "U8", "pin": "12", "net": "GND"}, {"ref": "U8", "pin": "24", "net": "+5V"}, {"ref": "H7", "pin": "1", "net": "ESP_5V"}, {"ref": "H7", "pin": "2", "net": "GND"}, {"ref": "H7", "pin": "3", "net": "VDD"}, {"ref": "H7", "pin": "4", "net": "ESP_IO4"}, {"ref": "H7", "pin": "5", "net": "ESP_IO5"}, {"ref": "H7", "pin": "6", "net": "ESP_IO6"}, {"ref": "H7", "pin": "7", "net": "ESP_IO7"}, {"ref": "H7", "pin": "8", "net": "SCL"}, {"ref": "H7", "pin": "9", "net": "SDA"}, {"ref": "H8", "pin": "1", "net": "+5V"}, {"ref": "H8", "pin": "2", "net": "GND"}, {"ref": "H8", "pin": "3", "net": "VDD"}, {"ref": "H8", "pin": "4", "net": "ESP_IO4"}, {"ref": "H8", "pin": "5", "net": "ESP_IO5"}, {"ref": "H8", "pin": "6", "net": "ESP_IO6"}, {"ref": "H8", "pin": "7", "net": "ESP_IO7"}, {"ref": "H8", "pin": "8", "net": "SCL"}, {"ref": "H8", "pin": "9", "net": "SDA"}, {"ref": "H6", "pin": "1", "net": "ESP_H6_1"}, {"ref": "H6", "pin": "2", "net": "ESP_H6_2"}, {"ref": "H6", "pin": "3", "net": "ESP_H6_3"}, {"ref": "H6", "pin": "4", "net": "ESP_H6_4"}, {"ref": "H6", "pin": "5", "net": "ESP_H6_5"}, {"ref": "H6", "pin": "6", "net": "ESP_H6_6"}, {"ref": "H6", "pin": "7", "net": "ESP_H6_7"}, {"ref": "H6", "pin": "8", "net": "ESP_H6_8"}, {"ref": "H6", "pin": "9", "net": "ESP_H6_9"}, {"ref": "H9", "pin": "1", "net": "ESP_H6_9"}, {"ref": "H9", "pin": "2", "net": "ESP_H6_8"}, {"ref": "H9", "pin": "3", "net": "ESP_H6_7"}, {"ref": "H9", "pin": "4", "net": "ESP_H6_6"}, {"ref": "H9", "pin": "5", "net": "ESP_H6_5"}, {"ref": "H9", "pin": "6", "net": "ESP_H6_4"}, {"ref": "H9", "pin": "7", "net": "ESP_H6_3"}, {"ref": "H9", "pin": "8", "net": "ESP_H6_2"}, {"ref": "H9", "pin": "9", "net": "ESP_H6_1"}, {"ref": "CON1", "pin": "1", "net": "GND"}, {"ref": "CON1", "pin": "2", "net": "VDD"}, {"ref": "CON1", "pin": "3", "net": "SCL"}, {"ref": "CON1", "pin": "4", "net": "SDA"}, {"ref": "P4", "pin": "1", "net": "+5V"}, {"ref": "P4", "pin": "2", "net": "+5V"}, {"ref": "P4", "pin": "3", "net": "+5V"}, {"ref": "P4", "pin": "4", "net": "+5V"}, {"ref": "P4", "pin": "5", "net": "GND"}, {"ref": "P4", "pin": "6", "net": "GND"}, {"ref": "P4", "pin": "7", "net": "GND"}, {"ref": "P4", "pin": "8", "net": "GND"}, {"ref": "P4", "pin": "9", "net": "GND"}, {"ref": "P4", "pin": "10", "net": "GND"}, {"ref": "R106", "pin": "1", "net": "ESP_5V"}, {"ref": "R106", "pin": "2", "net": "+5V"}, {"ref": "R1", "pin": "1", "net": "F0"}, {"ref": "R1", "pin": "2", "net": "FM0"}, {"ref": "R2", "pin": "1", "net": "F1"}, {"ref": "R2", "pin": "2", "net": "FM1"}, {"ref": "R3", "pin": "1", "net": "F2"}, {"ref": "R3", "pin": "2", "net": "FM2"}, {"ref": "R4", "pin": "1", "net": "F3"}, {"ref": "R4", "pin": "2", "net": "FM3"}, {"ref": "R5", "pin": "1", "net": "F4"}, {"ref": "R5", "pin": "2", "net": "FM4"}, {"ref": "R6", "pin": "1", "net": "F5"}, {"ref": "R6", "pin": "2", "net": "FM5"}, {"ref": "R7", "pin": "1", "net": "F6"}, {"ref": "R7", "pin": "2", "net": "FM6"}, {"ref": "R8", "pin": "1", "net": "F7"}, {"ref": "R8", "pin": "2", "net": "FM7"}, {"ref": "R9", "pin": "1", "net": "CN8"}, {"ref": "R9", "pin": "2", "net": "CN8M"}, {"ref": "R26", "pin": "1", "net": "LKB0"}, {"ref": "R26", "pin": "2", "net": "GND"}, {"ref": "R27", "pin": "1", "net": "LKB1"}, {"ref": "R27", "pin": "2", "net": "GND"}, {"ref": "R28", "pin": "1", "net": "LKB2"}, {"ref": "R28", "pin": "2", "net": "GND"}, {"ref": "R29", "pin": "1", "net": "LKB3"}, {"ref": "R29", "pin": "2", "net": "GND"}, {"ref": "R30", "pin": "1", "net": "LKB4"}, {"ref": "R30", "pin": "2", "net": "GND"}, {"ref": "R31", "pin": "1", "net": "LKB5"}, {"ref": "R31", "pin": "2", "net": "GND"}, {"ref": "R32", "pin": "1", "net": "LKB6"}, {"ref": "R32", "pin": "2", "net": "GND"}, {"ref": "R33", "pin": "1", "net": "LKB7"}, {"ref": "R33", "pin": "2", "net": "GND"}, {"ref": "R34", "pin": "1", "net": "LKC0"}, {"ref": "R34", "pin": "2", "net": "GND"}, {"ref": "R35", "pin": "1", "net": "LKC1"}, {"ref": "R35", "pin": "2", "net": "GND"}, {"ref": "R36", "pin": "1", "net": "LKC2"}, {"ref": "R36", "pin": "2", "net": "GND"}, {"ref": "R37", "pin": "1", "net": "LKC3"}, {"ref": "R37", "pin": "2", "net": "GND"}, {"ref": "R38", "pin": "1", "net": "LKC4"}, {"ref": "R38", "pin": "2", "net": "GND"}, {"ref": "R39", "pin": "1", "net": "LKC5"}, {"ref": "R39", "pin": "2", "net": "GND"}, {"ref": "R40", "pin": "1", "net": "LKC6"}, {"ref": "R40", "pin": "2", "net": "GND"}, {"ref": "R41", "pin": "1", "net": "LKC7"}, {"ref": "R41", "pin": "2", "net": "GND"}, {"ref": "R42", "pin": "1", "net": "LKS1"}, {"ref": "R42", "pin": "2", "net": "GND"}, {"ref": "R43", "pin": "1", "net": "LKS2"}, {"ref": "R43", "pin": "2", "net": "GND"}, {"ref": "R44", "pin": "1", "net": "LKS3"}, {"ref": "R44", "pin": "2", "net": "GND"}, {"ref": "R45", "pin": "1", "net": "LKS4"}, {"ref": "R45", "pin": "2", "net": "GND"}, {"ref": "R46", "pin": "1", "net": "LKS5"}, {"ref": "R46", "pin": "2", "net": "GND"}, {"ref": "R47", "pin": "1", "net": "LKS6"}, {"ref": "R47", "pin": "2", "net": "GND"}, {"ref": "R51", "pin": "1", "net": "AEQB"}, {"ref": "R51", "pin": "2", "net": "VDD"}, {"ref": "R52", "pin": "1", "net": "RST_U2"}, {"ref": "R52", "pin": "2", "net": "VDD"}, {"ref": "R54", "pin": "1", "net": "RST_U4"}, {"ref": "R54", "pin": "2", "net": "VDD"}, {"ref": "R55", "pin": "1", "net": "RST_U5"}, {"ref": "R55", "pin": "2", "net": "VDD"}, {"ref": "R57", "pin": "1", "net": "U4_A1"}, {"ref": "R57", "pin": "2", "net": "VDD"}, {"ref": "R58", "pin": "1", "net": "U5_A0"}, {"ref": "R58", "pin": "2", "net": "VDD"}, {"ref": "R59", "pin": "1", "net": "U5_A1"}, {"ref": "R59", "pin": "2", "net": "VDD"}, {"ref": "R60", "pin": "1", "net": "LKY0"}, {"ref": "R60", "pin": "2", "net": "GND"}, {"ref": "R61", "pin": "1", "net": "LKY1"}, {"ref": "R61", "pin": "2", "net": "GND"}, {"ref": "R62", "pin": "1", "net": "LKY2"}, {"ref": "R62", "pin": "2", "net": "GND"}, {"ref": "R63", "pin": "1", "net": "LKY3"}, {"ref": "R63", "pin": "2", "net": "GND"}, {"ref": "R64", "pin": "1", "net": "LKY4"}, {"ref": "R64", "pin": "2", "net": "GND"}, {"ref": "R65", "pin": "1", "net": "LKY5"}, {"ref": "R65", "pin": "2", "net": "GND"}, {"ref": "R66", "pin": "1", "net": "LAF0"}, {"ref": "R66", "pin": "2", "net": "+5V"}, {"ref": "R67", "pin": "1", "net": "LAF1"}, {"ref": "R67", "pin": "2", "net": "+5V"}, {"ref": "R68", "pin": "1", "net": "LAF2"}, {"ref": "R68", "pin": "2", "net": "+5V"}, {"ref": "R69", "pin": "1", "net": "LAF3"}, {"ref": "R69", "pin": "2", "net": "+5V"}, {"ref": "R70", "pin": "1", "net": "LAF4"}, {"ref": "R70", "pin": "2", "net": "+5V"}, {"ref": "R71", "pin": "1", "net": "LAF5"}, {"ref": "R71", "pin": "2", "net": "+5V"}, {"ref": "R72", "pin": "1", "net": "LAF6"}, {"ref": "R72", "pin": "2", "net": "+5V"}, {"ref": "R73", "pin": "1", "net": "LAF7"}, {"ref": "R73", "pin": "2", "net": "+5V"}, {"ref": "LED1", "pin": "A", "net": "B0"}, {"ref": "LED1", "pin": "K", "net": "LKB0"}, {"ref": "LED2", "pin": "A", "net": "B1"}, {"ref": "LED2", "pin": "K", "net": "LKB1"}, {"ref": "LED3", "pin": "A", "net": "B2"}, {"ref": "LED3", "pin": "K", "net": "LKB2"}, {"ref": "LED4", "pin": "A", "net": "B3"}, {"ref": "LED4", "pin": "K", "net": "LKB3"}, {"ref": "LED5", "pin": "A", "net": "B4"}, {"ref": "LED5", "pin": "K", "net": "LKB4"}, {"ref": "LED6", "pin": "A", "net": "B5"}, {"ref": "LED6", "pin": "K", "net": "LKB5"}, {"ref": "LED7", "pin": "A", "net": "B6"}, {"ref": "LED7", "pin": "K", "net": "LKB6"}, {"ref": "LED8", "pin": "A", "net": "B7"}, {"ref": "LED8", "pin": "K", "net": "LKB7"}, {"ref": "LED9", "pin": "A", "net": "C0"}, {"ref": "LED9", "pin": "K", "net": "LKC0"}, {"ref": "LED10", "pin": "A", "net": "C1"}, {"ref": "LED10", "pin": "K", "net": "LKC1"}, {"ref": "LED11", "pin": "A", "net": "C2"}, {"ref": "LED11", "pin": "K", "net": "LKC2"}, {"ref": "LED12", "pin": "A", "net": "C3"}, {"ref": "LED12", "pin": "K", "net": "LKC3"}, {"ref": "LED13", "pin": "A", "net": "C4"}, {"ref": "LED13", "pin": "K", "net": "LKC4"}, {"ref": "LED14", "pin": "A", "net": "C5"}, {"ref": "LED14", "pin": "K", "net": "LKC5"}, {"ref": "LED15", "pin": "A", "net": "C6"}, {"ref": "LED15", "pin": "K", "net": "LKC6"}, {"ref": "LED16", "pin": "A", "net": "C7"}, {"ref": "LED16", "pin": "K", "net": "LKC7"}, {"ref": "LED17", "pin": "A", "net": "LED_CSR1"}, {"ref": "LED17", "pin": "K", "net": "LKS1"}, {"ref": "LED18", "pin": "A", "net": "LED_CSR2"}, {"ref": "LED18", "pin": "K", "net": "LKS2"}, {"ref": "LED19", "pin": "A", "net": "LED_CSR3"}, {"ref": "LED19", "pin": "K", "net": "LKS3"}, {"ref": "LED20", "pin": "A", "net": "LED_CSR4"}, {"ref": "LED20", "pin": "K", "net": "LKS4"}, {"ref": "LED21", "pin": "A", "net": "LED_CSR5"}, {"ref": "LED21", "pin": "K", "net": "LKS5"}, {"ref": "LED22", "pin": "A", "net": "LED_CSR6"}, {"ref": "LED22", "pin": "K", "net": "LKS6"}, {"ref": "LED23", "pin": "A", "net": "S0"}, {"ref": "LED23", "pin": "K", "net": "LKY0"}, {"ref": "LED24", "pin": "A", "net": "S1"}, {"ref": "LED24", "pin": "K", "net": "LKY1"}, {"ref": "LED25", "pin": "A", "net": "S2"}, {"ref": "LED25", "pin": "K", "net": "LKY2"}, {"ref": "LED26", "pin": "A", "net": "S3"}, {"ref": "LED26", "pin": "K", "net": "LKY3"}, {"ref": "LED27", "pin": "A", "net": "M"}, {"ref": "LED27", "pin": "K", "net": "LKY4"}, {"ref": "LED28", "pin": "A", "net": "CN"}, {"ref": "LED28", "pin": "K", "net": "LKY5"}, {"ref": "LED29", "pin": "A", "net": "LAF0"}, {"ref": "LED29", "pin": "K", "net": "F0"}, {"ref": "LED30", "pin": "A", "net": "LAF1"}, {"ref": "LED30", "pin": "K", "net": "F1"}, {"ref": "LED31", "pin": "A", "net": "LAF2"}, {"ref": "LED31", "pin": "K", "net": "F2"}, {"ref": "LED32", "pin": "A", "net": "LAF3"}, {"ref": "LED32", "pin": "K", "net": "F3"}, {"ref": "LED33", "pin": "A", "net": "LAF4"}, {"ref": "LED33", "pin": "K", "net": "F4"}, {"ref": "LED34", "pin": "A", "net": "LAF5"}, {"ref": "LED34", "pin": "K", "net": "F5"}, {"ref": "LED35", "pin": "A", "net": "LAF6"}, {"ref": "LED35", "pin": "K", "net": "F6"}, {"ref": "LED36", "pin": "A", "net": "LAF7"}, {"ref": "LED36", "pin": "K", "net": "F7"}, {"ref": "C1", "pin": "1", "net": "+5V"}, {"ref": "C1", "pin": "2", "net": "GND"}, {"ref": "C2", "pin": "1", "net": "VDD"}, {"ref": "C2", "pin": "2", "net": "GND"}, {"ref": "C3", "pin": "1", "net": "VDD"}, {"ref": "C3", "pin": "2", "net": "GND"}, {"ref": "C5", "pin": "1", "net": "VDD"}, {"ref": "C5", "pin": "2", "net": "GND"}, {"ref": "C6", "pin": "1", "net": "VDD"}, {"ref": "C6", "pin": "2", "net": "GND"}, {"ref": "C10", "pin": "1", "net": "+5V"}, {"ref": "C10", "pin": "2", "net": "GND"}, {"ref": "C11", "pin": "1", "net": "+5V"}, {"ref": "C11", "pin": "2", "net": "GND"}], "power": ["+5V", "VDD"], "ground": ["GND"], "pcb": {"width": 5000, "margin": 100, "rowGap": 100, "gap": 40, "orient": {"MCP23017": "dip", "LED_Y": "horiz", "LED_G": "horiz", "LS181": "dip", "IDC10": "dip", "HDR9": "vert", "HDR4": "horiz", "R0_1206": "horiz", "R10K": "vert", "R1K": "vert", "R330": "vert", "C100N": "vert", "C10U": "vert", "LED": "horiz"}, "minBox": {"LED": [200, 200], "LED_Y": [200, 200], "LED_G": [200, 200], "C10U": [210, 210], "IDC10": [800, 360]}, "rows": [{"name": "front LEDs", "parts": ["LED8", "LED7", "LED6", "LED5", "LED4", "LED3", "LED2", "LED1", "|", "LED16", "LED15", "LED14", "LED13", "LED12", "LED11", "LED10", "LED9", "|", "LED17", "LED18", "LED19", "LED20", "LED21", "LED22"], "gap": 10, "sep": 40}, {"name": "LED resistors", "under": {"R26": "LED1", "R27": "LED2", "R28": "LED3", "R29": "LED4", "R30": "LED5", "R31": "LED6", "R32": "LED7", "R33": "LED8", "R34": "LED9", "R35": "LED10", "R36": "LED11", "R37": "LED12", "R38": "LED13", "R39": "LED14", "R40": "LED15", "R41": "LED16", "R42": "LED17", "R43": "LED18", "R44": "LED19", "R45": "LED20", "R46": "LED21", "R47": "LED22"}}, {"name": "'181s + F series", "parts": ["C10", "U9", "|", "C11", "U8", "|", "R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8", "R9"]}, {"name": "MCP B, C + enable pull-ups", "parts": ["C3", "U2", "|", "R51"]}, {"name": "MCP control, F + reset/address", "parts": ["C5", "U4", "|", "C6", "U5", "|", "R52", "R54", "R55", "R57", "R58", "R59"]}, {"name": "internal LEDs: control (yellow) + F (green, inverted)", "parts": ["LED23", "LED24", "LED25", "LED26", "LED27", "LED28", "|", "LED29", "LED30", "LED31", "LED32", "LED33", "LED34", "LED35", "LED36"]}, {"name": "internal LED resistors", "under": {"R60": "LED23", "R61": "LED24", "R62": "LED25", "R63": "LED26", "R64": "LED27", "R65": "LED28", "R66": "LED29", "R67": "LED30", "R68": "LED31", "R69": "LED32", "R70": "LED33", "R71": "LED34", "R72": "LED35", "R73": "LED36"}}, {"name": "back: ESP32 module, OLED, power", "parts": ["H6", "H7", "|", "H8", "H9", "|", "CON1", "|", "P4", "|", "R106", "C1", "C2"]}]}} is filled in by build_eext.py from design.py. Do not hand-edit data here.
 * Modes:
 *   probe - A1: places one of each library part off to the side, reports its pins, checks every pin the design needs exists,
 *           deletes them again. Changes nothing.
 *   draw  - A2: on an EMPTY page: places all parts, sets designators, puts a named stub on every used pin (same name =
 *           connected), +5V / VDD / GND get power flags. Reads the wires back and lists any net it could not find.
 * Guards: page must be empty; pins are matched by NUMBER (LEDs by name A/K), never guessed; an LCSC number must match exactly.
 */
async function aluBuild(eda, MODE) {
  const DATA = {"lib": {"MCP23017": ["C647352", "MCP23017-E/SP"], "LS181": ["C561300", "XD74LS181"], "HDR9": ["C492408", "PZ254V-11-09P"], "HDR4": ["C492403", "PZ254V-11-04P"], "IDC10": ["C9140", "IDC Box 2X5 2.54MM"], "R0_1206": ["C2907406", "FRC1206P000 TS"], "R10K": ["C119202", "MF1/8W-10KΩ±1% T"], "R1K": ["C119324", "MF1/4W-1KΩ±1% T"], "R330": ["C119313", "MF1/4W-330Ω±1% T"], "C100N": ["C254085", "CC1H104MC1FD3F6C10MF"], "C10U": ["C43798", "KF106M016B05RR0VH2FP0"], "LED": ["C87271", "333-2SURD/S530-A3"], "LED_Y": ["C124645", "333-2UYD/S530-A3"], "LED_G": ["C88163", "333-2SYGD/S530-E2"]}, "parts": [{"ref": "U2", "key": "MCP23017", "x": 800, "y": 3600, "rot": 0}, {"ref": "U4", "key": "MCP23017", "x": 1600, "y": 3600, "rot": 0}, {"ref": "U5", "key": "MCP23017", "x": 2400, "y": 3600, "rot": 0}, {"ref": "U9", "key": "LS181", "x": 800, "y": 2550, "rot": 0}, {"ref": "U8", "key": "LS181", "x": 1600, "y": 2550, "rot": 0}, {"ref": "H7", "key": "HDR9", "x": 1250, "y": 1700, "rot": 0}, {"ref": "H8", "key": "HDR9", "x": 1700, "y": 1700, "rot": 0}, {"ref": "H6", "key": "HDR9", "x": 800, "y": 1700, "rot": 0}, {"ref": "H9", "key": "HDR9", "x": 2150, "y": 1700, "rot": 0}, {"ref": "CON1", "key": "HDR4", "x": 2600, "y": 1700, "rot": 0}, {"ref": "P4", "key": "IDC10", "x": 3050, "y": 1700, "rot": 0}, {"ref": "R106", "key": "R0_1206", "x": 3500, "y": 1700, "rot": 0}, {"ref": "R1", "key": "R1K", "x": 500, "y": 1150, "rot": 90}, {"ref": "R2", "key": "R1K", "x": 700, "y": 1150, "rot": 90}, {"ref": "R3", "key": "R1K", "x": 900, "y": 1150, "rot": 90}, {"ref": "R4", "key": "R1K", "x": 1100, "y": 1150, "rot": 90}, {"ref": "R5", "key": "R1K", "x": 1300, "y": 1150, "rot": 90}, {"ref": "R6", "key": "R1K", "x": 1500, "y": 1150, "rot": 90}, {"ref": "R7", "key": "R1K", "x": 1700, "y": 1150, "rot": 90}, {"ref": "R8", "key": "R1K", "x": 1900, "y": 1150, "rot": 90}, {"ref": "R9", "key": "R1K", "x": 2100, "y": 1150, "rot": 90}, {"ref": "R26", "key": "R1K", "x": 2300, "y": 1150, "rot": 90}, {"ref": "R27", "key": "R1K", "x": 2500, "y": 1150, "rot": 90}, {"ref": "R28", "key": "R1K", "x": 2700, "y": 1150, "rot": 90}, {"ref": "R29", "key": "R1K", "x": 2900, "y": 1150, "rot": 90}, {"ref": "R30", "key": "R1K", "x": 3100, "y": 1150, "rot": 90}, {"ref": "R31", "key": "R1K", "x": 3300, "y": 1150, "rot": 90}, {"ref": "R32", "key": "R1K", "x": 3500, "y": 1150, "rot": 90}, {"ref": "R33", "key": "R1K", "x": 3700, "y": 1150, "rot": 90}, {"ref": "R34", "key": "R1K", "x": 3900, "y": 1150, "rot": 90}, {"ref": "R35", "key": "R1K", "x": 4100, "y": 1150, "rot": 90}, {"ref": "R36", "key": "R1K", "x": 4300, "y": 1150, "rot": 90}, {"ref": "R37", "key": "R1K", "x": 500, "y": 800, "rot": 90}, {"ref": "R38", "key": "R1K", "x": 700, "y": 800, "rot": 90}, {"ref": "R39", "key": "R1K", "x": 900, "y": 800, "rot": 90}, {"ref": "R40", "key": "R1K", "x": 1100, "y": 800, "rot": 90}, {"ref": "R41", "key": "R1K", "x": 1300, "y": 800, "rot": 90}, {"ref": "R42", "key": "R330", "x": 1500, "y": 800, "rot": 90}, {"ref": "R43", "key": "R330", "x": 1700, "y": 800, "rot": 90}, {"ref": "R44", "key": "R330", "x": 1900, "y": 800, "rot": 90}, {"ref": "R45", "key": "R330", "x": 2100, "y": 800, "rot": 90}, {"ref": "R46", "key": "R330", "x": 2300, "y": 800, "rot": 90}, {"ref": "R47", "key": "R330", "x": 2500, "y": 800, "rot": 90}, {"ref": "R51", "key": "R10K", "x": 2700, "y": 800, "rot": 90}, {"ref": "R52", "key": "R10K", "x": 2900, "y": 800, "rot": 90}, {"ref": "R54", "key": "R10K", "x": 3100, "y": 800, "rot": 90}, {"ref": "R55", "key": "R10K", "x": 3300, "y": 800, "rot": 90}, {"ref": "R57", "key": "R10K", "x": 3500, "y": 800, "rot": 90}, {"ref": "R58", "key": "R10K", "x": 3700, "y": 800, "rot": 90}, {"ref": "R59", "key": "R10K", "x": 3900, "y": 800, "rot": 90}, {"ref": "R60", "key": "R330", "x": 4100, "y": 800, "rot": 90}, {"ref": "R61", "key": "R330", "x": 4300, "y": 800, "rot": 90}, {"ref": "R62", "key": "R330", "x": 500, "y": 450, "rot": 90}, {"ref": "R63", "key": "R330", "x": 700, "y": 450, "rot": 90}, {"ref": "R64", "key": "R330", "x": 900, "y": 450, "rot": 90}, {"ref": "R65", "key": "R330", "x": 1100, "y": 450, "rot": 90}, {"ref": "R66", "key": "R1K", "x": 1300, "y": 450, "rot": 90}, {"ref": "R67", "key": "R1K", "x": 1500, "y": 450, "rot": 90}, {"ref": "R68", "key": "R1K", "x": 1700, "y": 450, "rot": 90}, {"ref": "R69", "key": "R1K", "x": 1900, "y": 450, "rot": 90}, {"ref": "R70", "key": "R1K", "x": 2100, "y": 450, "rot": 90}, {"ref": "R71", "key": "R1K", "x": 2300, "y": 450, "rot": 90}, {"ref": "R72", "key": "R1K", "x": 2500, "y": 450, "rot": 90}, {"ref": "R73", "key": "R1K", "x": 2700, "y": 450, "rot": 90}, {"ref": "LED1", "key": "LED", "x": 2900, "y": 450, "rot": 90}, {"ref": "LED2", "key": "LED", "x": 3100, "y": 450, "rot": 90}, {"ref": "LED3", "key": "LED", "x": 3300, "y": 450, "rot": 90}, {"ref": "LED4", "key": "LED", "x": 3500, "y": 450, "rot": 90}, {"ref": "LED5", "key": "LED", "x": 3700, "y": 450, "rot": 90}, {"ref": "LED6", "key": "LED", "x": 3900, "y": 450, "rot": 90}, {"ref": "LED7", "key": "LED", "x": 4100, "y": 450, "rot": 90}, {"ref": "LED8", "key": "LED", "x": 4300, "y": 450, "rot": 90}, {"ref": "LED9", "key": "LED", "x": 500, "y": 100, "rot": 90}, {"ref": "LED10", "key": "LED", "x": 700, "y": 100, "rot": 90}, {"ref": "LED11", "key": "LED", "x": 900, "y": 100, "rot": 90}, {"ref": "LED12", "key": "LED", "x": 1100, "y": 100, "rot": 90}, {"ref": "LED13", "key": "LED", "x": 1300, "y": 100, "rot": 90}, {"ref": "LED14", "key": "LED", "x": 1500, "y": 100, "rot": 90}, {"ref": "LED15", "key": "LED", "x": 1700, "y": 100, "rot": 90}, {"ref": "LED16", "key": "LED", "x": 1900, "y": 100, "rot": 90}, {"ref": "LED17", "key": "LED", "x": 2100, "y": 100, "rot": 90}, {"ref": "LED18", "key": "LED", "x": 2300, "y": 100, "rot": 90}, {"ref": "LED19", "key": "LED", "x": 2500, "y": 100, "rot": 90}, {"ref": "LED20", "key": "LED", "x": 2700, "y": 100, "rot": 90}, {"ref": "LED21", "key": "LED", "x": 2900, "y": 100, "rot": 90}, {"ref": "LED22", "key": "LED", "x": 3100, "y": 100, "rot": 90}, {"ref": "LED23", "key": "LED_Y", "x": 3300, "y": 100, "rot": 90}, {"ref": "LED24", "key": "LED_Y", "x": 3500, "y": 100, "rot": 90}, {"ref": "LED25", "key": "LED_Y", "x": 3700, "y": 100, "rot": 90}, {"ref": "LED26", "key": "LED_Y", "x": 3900, "y": 100, "rot": 90}, {"ref": "LED27", "key": "LED_Y", "x": 4100, "y": 100, "rot": 90}, {"ref": "LED28", "key": "LED_Y", "x": 4300, "y": 100, "rot": 90}, {"ref": "LED29", "key": "LED_G", "x": 500, "y": -250, "rot": 90}, {"ref": "LED30", "key": "LED_G", "x": 700, "y": -250, "rot": 90}, {"ref": "LED31", "key": "LED_G", "x": 900, "y": -250, "rot": 90}, {"ref": "LED32", "key": "LED_G", "x": 1100, "y": -250, "rot": 90}, {"ref": "LED33", "key": "LED_G", "x": 1300, "y": -250, "rot": 90}, {"ref": "LED34", "key": "LED_G", "x": 1500, "y": -250, "rot": 90}, {"ref": "LED35", "key": "LED_G", "x": 1700, "y": -250, "rot": 90}, {"ref": "LED36", "key": "LED_G", "x": 1900, "y": -250, "rot": 90}, {"ref": "C1", "key": "C10U", "x": 3950, "y": 1700, "rot": 0}, {"ref": "C2", "key": "C10U", "x": 4400, "y": 1700, "rot": 0}, {"ref": "C3", "key": "C100N", "x": 2100, "y": -250, "rot": 90}, {"ref": "C5", "key": "C100N", "x": 2300, "y": -250, "rot": 90}, {"ref": "C6", "key": "C100N", "x": 2500, "y": -250, "rot": 90}, {"ref": "C10", "key": "C100N", "x": 2700, "y": -250, "rot": 90}, {"ref": "C11", "key": "C100N", "x": 2900, "y": -250, "rot": 90}], "conn": [{"ref": "U2", "pin": "9", "net": "VDD"}, {"ref": "U2", "pin": "10", "net": "GND"}, {"ref": "U2", "pin": "12", "net": "SCL"}, {"ref": "U2", "pin": "13", "net": "SDA"}, {"ref": "U2", "pin": "15", "net": "GND"}, {"ref": "U2", "pin": "16", "net": "GND"}, {"ref": "U2", "pin": "17", "net": "GND"}, {"ref": "U2", "pin": "18", "net": "RST_U2"}, {"ref": "U2", "pin": "21", "net": "B0"}, {"ref": "U2", "pin": "22", "net": "B1"}, {"ref": "U2", "pin": "23", "net": "B2"}, {"ref": "U2", "pin": "24", "net": "B3"}, {"ref": "U2", "pin": "25", "net": "B4"}, {"ref": "U2", "pin": "26", "net": "B5"}, {"ref": "U2", "pin": "27", "net": "B6"}, {"ref": "U2", "pin": "28", "net": "B7"}, {"ref": "U2", "pin": "1", "net": "C0"}, {"ref": "U2", "pin": "2", "net": "C1"}, {"ref": "U2", "pin": "3", "net": "C2"}, {"ref": "U2", "pin": "4", "net": "C3"}, {"ref": "U2", "pin": "5", "net": "C4"}, {"ref": "U2", "pin": "6", "net": "C5"}, {"ref": "U2", "pin": "7", "net": "C6"}, {"ref": "U2", "pin": "8", "net": "C7"}, {"ref": "U4", "pin": "9", "net": "VDD"}, {"ref": "U4", "pin": "10", "net": "GND"}, {"ref": "U4", "pin": "12", "net": "SCL"}, {"ref": "U4", "pin": "13", "net": "SDA"}, {"ref": "U4", "pin": "15", "net": "GND"}, {"ref": "U4", "pin": "16", "net": "U4_A1"}, {"ref": "U4", "pin": "17", "net": "GND"}, {"ref": "U4", "pin": "18", "net": "RST_U4"}, {"ref": "U4", "pin": "21", "net": "S0"}, {"ref": "U4", "pin": "22", "net": "S1"}, {"ref": "U4", "pin": "23", "net": "S2"}, {"ref": "U4", "pin": "24", "net": "S3"}, {"ref": "U4", "pin": "25", "net": "M"}, {"ref": "U4", "pin": "26", "net": "CN"}, {"ref": "U4", "pin": "3", "net": "LED_CSR1"}, {"ref": "U4", "pin": "4", "net": "LED_CSR2"}, {"ref": "U4", "pin": "5", "net": "LED_CSR3"}, {"ref": "U4", "pin": "6", "net": "LED_CSR4"}, {"ref": "U4", "pin": "7", "net": "LED_CSR5"}, {"ref": "U4", "pin": "8", "net": "LED_CSR6"}, {"ref": "U5", "pin": "9", "net": "VDD"}, {"ref": "U5", "pin": "10", "net": "GND"}, {"ref": "U5", "pin": "12", "net": "SCL"}, {"ref": "U5", "pin": "13", "net": "SDA"}, {"ref": "U5", "pin": "15", "net": "U5_A0"}, {"ref": "U5", "pin": "16", "net": "U5_A1"}, {"ref": "U5", "pin": "17", "net": "GND"}, {"ref": "U5", "pin": "18", "net": "RST_U5"}, {"ref": "U5", "pin": "21", "net": "FM0"}, {"ref": "U5", "pin": "22", "net": "FM1"}, {"ref": "U5", "pin": "23", "net": "FM2"}, {"ref": "U5", "pin": "24", "net": "FM3"}, {"ref": "U5", "pin": "25", "net": "FM4"}, {"ref": "U5", "pin": "26", "net": "FM5"}, {"ref": "U5", "pin": "27", "net": "FM6"}, {"ref": "U5", "pin": "28", "net": "FM7"}, {"ref": "U5", "pin": "1", "net": "CN8M"}, {"ref": "U5", "pin": "2", "net": "AEQB"}, {"ref": "U9", "pin": "2", "net": "B0"}, {"ref": "U9", "pin": "23", "net": "B1"}, {"ref": "U9", "pin": "21", "net": "B2"}, {"ref": "U9", "pin": "19", "net": "B3"}, {"ref": "U9", "pin": "1", "net": "C0"}, {"ref": "U9", "pin": "22", "net": "C1"}, {"ref": "U9", "pin": "20", "net": "C2"}, {"ref": "U9", "pin": "18", "net": "C3"}, {"ref": "U9", "pin": "9", "net": "F0"}, {"ref": "U9", "pin": "10", "net": "F1"}, {"ref": "U9", "pin": "11", "net": "F2"}, {"ref": "U9", "pin": "13", "net": "F3"}, {"ref": "U9", "pin": "6", "net": "S0"}, {"ref": "U9", "pin": "5", "net": "S1"}, {"ref": "U9", "pin": "4", "net": "S2"}, {"ref": "U9", "pin": "3", "net": "S3"}, {"ref": "U9", "pin": "8", "net": "M"}, {"ref": "U9", "pin": "7", "net": "CN"}, {"ref": "U9", "pin": "16", "net": "CARRY4"}, {"ref": "U9", "pin": "14", "net": "AEQB"}, {"ref": "U9", "pin": "12", "net": "GND"}, {"ref": "U9", "pin": "24", "net": "+5V"}, {"ref": "U8", "pin": "2", "net": "B4"}, {"ref": "U8", "pin": "23", "net": "B5"}, {"ref": "U8", "pin": "21", "net": "B6"}, {"ref": "U8", "pin": "19", "net": "B7"}, {"ref": "U8", "pin": "1", "net": "C4"}, {"ref": "U8", "pin": "22", "net": "C5"}, {"ref": "U8", "pin": "20", "net": "C6"}, {"ref": "U8", "pin": "18", "net": "C7"}, {"ref": "U8", "pin": "9", "net": "F4"}, {"ref": "U8", "pin": "10", "net": "F5"}, {"ref": "U8", "pin": "11", "net": "F6"}, {"ref": "U8", "pin": "13", "net": "F7"}, {"ref": "U8", "pin": "6", "net": "S0"}, {"ref": "U8", "pin": "5", "net": "S1"}, {"ref": "U8", "pin": "4", "net": "S2"}, {"ref": "U8", "pin": "3", "net": "S3"}, {"ref": "U8", "pin": "8", "net": "M"}, {"ref": "U8", "pin": "7", "net": "CARRY4"}, {"ref": "U8", "pin": "16", "net": "CN8"}, {"ref": "U8", "pin": "14", "net": "AEQB"}, {"ref": "U8", "pin": "12", "net": "GND"}, {"ref": "U8", "pin": "24", "net": "+5V"}, {"ref": "H7", "pin": "1", "net": "ESP_5V"}, {"ref": "H7", "pin": "2", "net": "GND"}, {"ref": "H7", "pin": "3", "net": "VDD"}, {"ref": "H7", "pin": "4", "net": "ESP_IO4"}, {"ref": "H7", "pin": "5", "net": "ESP_IO5"}, {"ref": "H7", "pin": "6", "net": "ESP_IO6"}, {"ref": "H7", "pin": "7", "net": "ESP_IO7"}, {"ref": "H7", "pin": "8", "net": "SCL"}, {"ref": "H7", "pin": "9", "net": "SDA"}, {"ref": "H8", "pin": "1", "net": "+5V"}, {"ref": "H8", "pin": "2", "net": "GND"}, {"ref": "H8", "pin": "3", "net": "VDD"}, {"ref": "H8", "pin": "4", "net": "ESP_IO4"}, {"ref": "H8", "pin": "5", "net": "ESP_IO5"}, {"ref": "H8", "pin": "6", "net": "ESP_IO6"}, {"ref": "H8", "pin": "7", "net": "ESP_IO7"}, {"ref": "H8", "pin": "8", "net": "SCL"}, {"ref": "H8", "pin": "9", "net": "SDA"}, {"ref": "H6", "pin": "1", "net": "ESP_H6_1"}, {"ref": "H6", "pin": "2", "net": "ESP_H6_2"}, {"ref": "H6", "pin": "3", "net": "ESP_H6_3"}, {"ref": "H6", "pin": "4", "net": "ESP_H6_4"}, {"ref": "H6", "pin": "5", "net": "ESP_H6_5"}, {"ref": "H6", "pin": "6", "net": "ESP_H6_6"}, {"ref": "H6", "pin": "7", "net": "ESP_H6_7"}, {"ref": "H6", "pin": "8", "net": "ESP_H6_8"}, {"ref": "H6", "pin": "9", "net": "ESP_H6_9"}, {"ref": "H9", "pin": "1", "net": "ESP_H6_9"}, {"ref": "H9", "pin": "2", "net": "ESP_H6_8"}, {"ref": "H9", "pin": "3", "net": "ESP_H6_7"}, {"ref": "H9", "pin": "4", "net": "ESP_H6_6"}, {"ref": "H9", "pin": "5", "net": "ESP_H6_5"}, {"ref": "H9", "pin": "6", "net": "ESP_H6_4"}, {"ref": "H9", "pin": "7", "net": "ESP_H6_3"}, {"ref": "H9", "pin": "8", "net": "ESP_H6_2"}, {"ref": "H9", "pin": "9", "net": "ESP_H6_1"}, {"ref": "CON1", "pin": "1", "net": "GND"}, {"ref": "CON1", "pin": "2", "net": "VDD"}, {"ref": "CON1", "pin": "3", "net": "SCL"}, {"ref": "CON1", "pin": "4", "net": "SDA"}, {"ref": "P4", "pin": "1", "net": "+5V"}, {"ref": "P4", "pin": "2", "net": "+5V"}, {"ref": "P4", "pin": "3", "net": "+5V"}, {"ref": "P4", "pin": "4", "net": "+5V"}, {"ref": "P4", "pin": "5", "net": "GND"}, {"ref": "P4", "pin": "6", "net": "GND"}, {"ref": "P4", "pin": "7", "net": "GND"}, {"ref": "P4", "pin": "8", "net": "GND"}, {"ref": "P4", "pin": "9", "net": "GND"}, {"ref": "P4", "pin": "10", "net": "GND"}, {"ref": "R106", "pin": "1", "net": "ESP_5V"}, {"ref": "R106", "pin": "2", "net": "+5V"}, {"ref": "R1", "pin": "1", "net": "F0"}, {"ref": "R1", "pin": "2", "net": "FM0"}, {"ref": "R2", "pin": "1", "net": "F1"}, {"ref": "R2", "pin": "2", "net": "FM1"}, {"ref": "R3", "pin": "1", "net": "F2"}, {"ref": "R3", "pin": "2", "net": "FM2"}, {"ref": "R4", "pin": "1", "net": "F3"}, {"ref": "R4", "pin": "2", "net": "FM3"}, {"ref": "R5", "pin": "1", "net": "F4"}, {"ref": "R5", "pin": "2", "net": "FM4"}, {"ref": "R6", "pin": "1", "net": "F5"}, {"ref": "R6", "pin": "2", "net": "FM5"}, {"ref": "R7", "pin": "1", "net": "F6"}, {"ref": "R7", "pin": "2", "net": "FM6"}, {"ref": "R8", "pin": "1", "net": "F7"}, {"ref": "R8", "pin": "2", "net": "FM7"}, {"ref": "R9", "pin": "1", "net": "CN8"}, {"ref": "R9", "pin": "2", "net": "CN8M"}, {"ref": "R26", "pin": "1", "net": "LKB0"}, {"ref": "R26", "pin": "2", "net": "GND"}, {"ref": "R27", "pin": "1", "net": "LKB1"}, {"ref": "R27", "pin": "2", "net": "GND"}, {"ref": "R28", "pin": "1", "net": "LKB2"}, {"ref": "R28", "pin": "2", "net": "GND"}, {"ref": "R29", "pin": "1", "net": "LKB3"}, {"ref": "R29", "pin": "2", "net": "GND"}, {"ref": "R30", "pin": "1", "net": "LKB4"}, {"ref": "R30", "pin": "2", "net": "GND"}, {"ref": "R31", "pin": "1", "net": "LKB5"}, {"ref": "R31", "pin": "2", "net": "GND"}, {"ref": "R32", "pin": "1", "net": "LKB6"}, {"ref": "R32", "pin": "2", "net": "GND"}, {"ref": "R33", "pin": "1", "net": "LKB7"}, {"ref": "R33", "pin": "2", "net": "GND"}, {"ref": "R34", "pin": "1", "net": "LKC0"}, {"ref": "R34", "pin": "2", "net": "GND"}, {"ref": "R35", "pin": "1", "net": "LKC1"}, {"ref": "R35", "pin": "2", "net": "GND"}, {"ref": "R36", "pin": "1", "net": "LKC2"}, {"ref": "R36", "pin": "2", "net": "GND"}, {"ref": "R37", "pin": "1", "net": "LKC3"}, {"ref": "R37", "pin": "2", "net": "GND"}, {"ref": "R38", "pin": "1", "net": "LKC4"}, {"ref": "R38", "pin": "2", "net": "GND"}, {"ref": "R39", "pin": "1", "net": "LKC5"}, {"ref": "R39", "pin": "2", "net": "GND"}, {"ref": "R40", "pin": "1", "net": "LKC6"}, {"ref": "R40", "pin": "2", "net": "GND"}, {"ref": "R41", "pin": "1", "net": "LKC7"}, {"ref": "R41", "pin": "2", "net": "GND"}, {"ref": "R42", "pin": "1", "net": "LKS1"}, {"ref": "R42", "pin": "2", "net": "GND"}, {"ref": "R43", "pin": "1", "net": "LKS2"}, {"ref": "R43", "pin": "2", "net": "GND"}, {"ref": "R44", "pin": "1", "net": "LKS3"}, {"ref": "R44", "pin": "2", "net": "GND"}, {"ref": "R45", "pin": "1", "net": "LKS4"}, {"ref": "R45", "pin": "2", "net": "GND"}, {"ref": "R46", "pin": "1", "net": "LKS5"}, {"ref": "R46", "pin": "2", "net": "GND"}, {"ref": "R47", "pin": "1", "net": "LKS6"}, {"ref": "R47", "pin": "2", "net": "GND"}, {"ref": "R51", "pin": "1", "net": "AEQB"}, {"ref": "R51", "pin": "2", "net": "VDD"}, {"ref": "R52", "pin": "1", "net": "RST_U2"}, {"ref": "R52", "pin": "2", "net": "VDD"}, {"ref": "R54", "pin": "1", "net": "RST_U4"}, {"ref": "R54", "pin": "2", "net": "VDD"}, {"ref": "R55", "pin": "1", "net": "RST_U5"}, {"ref": "R55", "pin": "2", "net": "VDD"}, {"ref": "R57", "pin": "1", "net": "U4_A1"}, {"ref": "R57", "pin": "2", "net": "VDD"}, {"ref": "R58", "pin": "1", "net": "U5_A0"}, {"ref": "R58", "pin": "2", "net": "VDD"}, {"ref": "R59", "pin": "1", "net": "U5_A1"}, {"ref": "R59", "pin": "2", "net": "VDD"}, {"ref": "R60", "pin": "1", "net": "LKY0"}, {"ref": "R60", "pin": "2", "net": "GND"}, {"ref": "R61", "pin": "1", "net": "LKY1"}, {"ref": "R61", "pin": "2", "net": "GND"}, {"ref": "R62", "pin": "1", "net": "LKY2"}, {"ref": "R62", "pin": "2", "net": "GND"}, {"ref": "R63", "pin": "1", "net": "LKY3"}, {"ref": "R63", "pin": "2", "net": "GND"}, {"ref": "R64", "pin": "1", "net": "LKY4"}, {"ref": "R64", "pin": "2", "net": "GND"}, {"ref": "R65", "pin": "1", "net": "LKY5"}, {"ref": "R65", "pin": "2", "net": "GND"}, {"ref": "R66", "pin": "1", "net": "LAF0"}, {"ref": "R66", "pin": "2", "net": "+5V"}, {"ref": "R67", "pin": "1", "net": "LAF1"}, {"ref": "R67", "pin": "2", "net": "+5V"}, {"ref": "R68", "pin": "1", "net": "LAF2"}, {"ref": "R68", "pin": "2", "net": "+5V"}, {"ref": "R69", "pin": "1", "net": "LAF3"}, {"ref": "R69", "pin": "2", "net": "+5V"}, {"ref": "R70", "pin": "1", "net": "LAF4"}, {"ref": "R70", "pin": "2", "net": "+5V"}, {"ref": "R71", "pin": "1", "net": "LAF5"}, {"ref": "R71", "pin": "2", "net": "+5V"}, {"ref": "R72", "pin": "1", "net": "LAF6"}, {"ref": "R72", "pin": "2", "net": "+5V"}, {"ref": "R73", "pin": "1", "net": "LAF7"}, {"ref": "R73", "pin": "2", "net": "+5V"}, {"ref": "LED1", "pin": "A", "net": "B0"}, {"ref": "LED1", "pin": "K", "net": "LKB0"}, {"ref": "LED2", "pin": "A", "net": "B1"}, {"ref": "LED2", "pin": "K", "net": "LKB1"}, {"ref": "LED3", "pin": "A", "net": "B2"}, {"ref": "LED3", "pin": "K", "net": "LKB2"}, {"ref": "LED4", "pin": "A", "net": "B3"}, {"ref": "LED4", "pin": "K", "net": "LKB3"}, {"ref": "LED5", "pin": "A", "net": "B4"}, {"ref": "LED5", "pin": "K", "net": "LKB4"}, {"ref": "LED6", "pin": "A", "net": "B5"}, {"ref": "LED6", "pin": "K", "net": "LKB5"}, {"ref": "LED7", "pin": "A", "net": "B6"}, {"ref": "LED7", "pin": "K", "net": "LKB6"}, {"ref": "LED8", "pin": "A", "net": "B7"}, {"ref": "LED8", "pin": "K", "net": "LKB7"}, {"ref": "LED9", "pin": "A", "net": "C0"}, {"ref": "LED9", "pin": "K", "net": "LKC0"}, {"ref": "LED10", "pin": "A", "net": "C1"}, {"ref": "LED10", "pin": "K", "net": "LKC1"}, {"ref": "LED11", "pin": "A", "net": "C2"}, {"ref": "LED11", "pin": "K", "net": "LKC2"}, {"ref": "LED12", "pin": "A", "net": "C3"}, {"ref": "LED12", "pin": "K", "net": "LKC3"}, {"ref": "LED13", "pin": "A", "net": "C4"}, {"ref": "LED13", "pin": "K", "net": "LKC4"}, {"ref": "LED14", "pin": "A", "net": "C5"}, {"ref": "LED14", "pin": "K", "net": "LKC5"}, {"ref": "LED15", "pin": "A", "net": "C6"}, {"ref": "LED15", "pin": "K", "net": "LKC6"}, {"ref": "LED16", "pin": "A", "net": "C7"}, {"ref": "LED16", "pin": "K", "net": "LKC7"}, {"ref": "LED17", "pin": "A", "net": "LED_CSR1"}, {"ref": "LED17", "pin": "K", "net": "LKS1"}, {"ref": "LED18", "pin": "A", "net": "LED_CSR2"}, {"ref": "LED18", "pin": "K", "net": "LKS2"}, {"ref": "LED19", "pin": "A", "net": "LED_CSR3"}, {"ref": "LED19", "pin": "K", "net": "LKS3"}, {"ref": "LED20", "pin": "A", "net": "LED_CSR4"}, {"ref": "LED20", "pin": "K", "net": "LKS4"}, {"ref": "LED21", "pin": "A", "net": "LED_CSR5"}, {"ref": "LED21", "pin": "K", "net": "LKS5"}, {"ref": "LED22", "pin": "A", "net": "LED_CSR6"}, {"ref": "LED22", "pin": "K", "net": "LKS6"}, {"ref": "LED23", "pin": "A", "net": "S0"}, {"ref": "LED23", "pin": "K", "net": "LKY0"}, {"ref": "LED24", "pin": "A", "net": "S1"}, {"ref": "LED24", "pin": "K", "net": "LKY1"}, {"ref": "LED25", "pin": "A", "net": "S2"}, {"ref": "LED25", "pin": "K", "net": "LKY2"}, {"ref": "LED26", "pin": "A", "net": "S3"}, {"ref": "LED26", "pin": "K", "net": "LKY3"}, {"ref": "LED27", "pin": "A", "net": "M"}, {"ref": "LED27", "pin": "K", "net": "LKY4"}, {"ref": "LED28", "pin": "A", "net": "CN"}, {"ref": "LED28", "pin": "K", "net": "LKY5"}, {"ref": "LED29", "pin": "A", "net": "LAF0"}, {"ref": "LED29", "pin": "K", "net": "F0"}, {"ref": "LED30", "pin": "A", "net": "LAF1"}, {"ref": "LED30", "pin": "K", "net": "F1"}, {"ref": "LED31", "pin": "A", "net": "LAF2"}, {"ref": "LED31", "pin": "K", "net": "F2"}, {"ref": "LED32", "pin": "A", "net": "LAF3"}, {"ref": "LED32", "pin": "K", "net": "F3"}, {"ref": "LED33", "pin": "A", "net": "LAF4"}, {"ref": "LED33", "pin": "K", "net": "F4"}, {"ref": "LED34", "pin": "A", "net": "LAF5"}, {"ref": "LED34", "pin": "K", "net": "F5"}, {"ref": "LED35", "pin": "A", "net": "LAF6"}, {"ref": "LED35", "pin": "K", "net": "F6"}, {"ref": "LED36", "pin": "A", "net": "LAF7"}, {"ref": "LED36", "pin": "K", "net": "F7"}, {"ref": "C1", "pin": "1", "net": "+5V"}, {"ref": "C1", "pin": "2", "net": "GND"}, {"ref": "C2", "pin": "1", "net": "VDD"}, {"ref": "C2", "pin": "2", "net": "GND"}, {"ref": "C3", "pin": "1", "net": "VDD"}, {"ref": "C3", "pin": "2", "net": "GND"}, {"ref": "C5", "pin": "1", "net": "VDD"}, {"ref": "C5", "pin": "2", "net": "GND"}, {"ref": "C6", "pin": "1", "net": "VDD"}, {"ref": "C6", "pin": "2", "net": "GND"}, {"ref": "C10", "pin": "1", "net": "+5V"}, {"ref": "C10", "pin": "2", "net": "GND"}, {"ref": "C11", "pin": "1", "net": "+5V"}, {"ref": "C11", "pin": "2", "net": "GND"}], "power": ["+5V", "VDD"], "ground": ["GND"], "pcb": {"width": 5000, "margin": 100, "rowGap": 100, "gap": 40, "orient": {"MCP23017": "dip", "LED_Y": "horiz", "LED_G": "horiz", "LS181": "dip", "IDC10": "dip", "HDR9": "vert", "HDR4": "horiz", "R0_1206": "horiz", "R10K": "vert", "R1K": "vert", "R330": "vert", "C100N": "vert", "C10U": "vert", "LED": "horiz"}, "minBox": {"LED": [200, 200], "LED_Y": [200, 200], "LED_G": [200, 200], "C10U": [210, 210], "IDC10": [800, 360]}, "rows": [{"name": "front LEDs", "parts": ["LED8", "LED7", "LED6", "LED5", "LED4", "LED3", "LED2", "LED1", "|", "LED16", "LED15", "LED14", "LED13", "LED12", "LED11", "LED10", "LED9", "|", "LED17", "LED18", "LED19", "LED20", "LED21", "LED22"], "gap": 10, "sep": 40}, {"name": "LED resistors", "under": {"R26": "LED1", "R27": "LED2", "R28": "LED3", "R29": "LED4", "R30": "LED5", "R31": "LED6", "R32": "LED7", "R33": "LED8", "R34": "LED9", "R35": "LED10", "R36": "LED11", "R37": "LED12", "R38": "LED13", "R39": "LED14", "R40": "LED15", "R41": "LED16", "R42": "LED17", "R43": "LED18", "R44": "LED19", "R45": "LED20", "R46": "LED21", "R47": "LED22"}}, {"name": "'181s + F series", "parts": ["C10", "U9", "|", "C11", "U8", "|", "R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8", "R9"]}, {"name": "MCP B, C + enable pull-ups", "parts": ["C3", "U2", "|", "R51"]}, {"name": "MCP control, F + reset/address", "parts": ["C5", "U4", "|", "C6", "U5", "|", "R52", "R54", "R55", "R57", "R58", "R59"]}, {"name": "internal LEDs: control (yellow) + F (green, inverted)", "parts": ["LED23", "LED24", "LED25", "LED26", "LED27", "LED28", "|", "LED29", "LED30", "LED31", "LED32", "LED33", "LED34", "LED35", "LED36"]}, {"name": "internal LED resistors", "under": {"R60": "LED23", "R61": "LED24", "R62": "LED25", "R63": "LED26", "R64": "LED27", "R65": "LED28", "R66": "LED29", "R67": "LED30", "R68": "LED31", "R69": "LED32", "R70": "LED33", "R71": "LED34", "R72": "LED35", "R73": "LED36"}}, {"name": "back: ESP32 module, OLED, power", "parts": ["H6", "H7", "|", "H8", "H9", "|", "CON1", "|", "P4", "|", "R106", "C1", "C2"]}]}};
  const report = { mode: MODE, placed: 0, wires: 0, flags: 0, problems: [] };
  const SG = (o, k) => { try { return o['getState_' + k](); } catch (e) { return undefined; } };
  const norm = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const snap10 = v => Math.round(v / 10) * 10;
  const msg = e => String((e && e.message) || e);
  const ALIAS = { A: ['A', 'ANODE', 'P'], K: ['K', 'C', 'CATHODE', 'N'] };
  const devCache = {};

  async function device(key) {
    if (key in devCache) return devCache[key];
    const [lcsc, mpn] = DATA.lib[key];
    const tryL = async (...a) => { try { const f = await eda.lib_Device.getByLcscIds(...a); return Array.isArray(f) ? f : (f ? [f] : []); } catch (e) { return []; } };
    let list = await tryL(lcsc, undefined, true);
    if (!list.length) list = await tryL(lcsc);
    if (!list.length) {   // keyword search, keep only hits that carry this exact LCSC number (or exact MPN)
      const vals = o => { const v = []; const walk = x => { if (x && typeof x === 'object') Object.values(x).forEach(walk); else if (x != null) v.push(String(x).toUpperCase().trim()); }; walk(o); return v; };
      for (const kw of [lcsc, mpn]) {
        let res = null; try { res = await eda.lib_Device.search(kw); } catch (e) {}
        const hits = Array.isArray(res) ? res : (res && Array.isArray(res.list) ? res.list : []);
        const mine = hits.filter(h => vals(h).includes(lcsc.toUpperCase()) || vals(h).includes(mpn.toUpperCase()));
        if (mine.length) { list = mine; report.searched = Object.assign(report.searched || {}, { [key]: 'found by search "' + kw + '"' }); break; }
      }
    }
    const hasFoot = it => Object.keys(it || {}).some(k => /foot/i.test(k) && it[k] && JSON.stringify(it[k]) !== '""' && JSON.stringify(it[k]) !== '{}');
    const item = list.find(hasFoot) || list[0] || null;
    if (!item) report.problems.push(key + ': LCSC ' + lcsc + ' (' + mpn + ') not found in the library - nothing substituted');
    else if (!item.libraryUuid) { try { item.libraryUuid = await eda.lib_LibrariesList.getSystemLibraryUuid(); } catch (e) {} }
    devCache[key] = item;
    return item;
  }

  async function pinsOf(comp) {
    let pins = null;
    try { pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(comp.getState_PrimitiveId()); } catch (e) {}
    if (!pins || !pins.length) { try { pins = await comp.getAllPins(); } catch (e) {} }
    return (pins || []).map(p => ({ name: String(SG(p, 'PinName') ?? p.pinName ?? ''), number: String(SG(p, 'PinNumber') ?? p.pinNumber ?? ''),
      x: SG(p, 'X') ?? p.x, y: SG(p, 'Y') ?? p.y }));
  }

  function findPin(pins, want) {
    if (/^\d+$/.test(want)) return pins.find(p => norm(p.number) === norm(want)) || null;
    const al = (ALIAS[want] || [want]).map(norm);
    return pins.find(p => norm(p.name) && al.includes(norm(p.name))) || null;   // by NAME only
  }

  async function create(key, x, y, rot) {
    const dev = await device(key); if (!dev) return null;
    try { return (await eda.sch_PrimitiveComponent.create(dev, x, y, undefined, rot || 0, false, true, true)) || null; }
    catch (e) { report.problems.push(key + ': create failed: ' + msg(e)); return null; }
  }
  async function setRef(c, ref) {
    try { await eda.sch_PrimitiveComponent.modify(c.getState_PrimitiveId(), { designator: ref }); return; } catch (e) {}
    try { const a = c.toAsync(); a.setState_Designator(ref); await a.done(); } catch (e) { report.problems.push(ref + ': designator not set - set it by hand'); }
  }
  const wantsOf = key => { const refs = DATA.parts.filter(p => p.key === key).map(p => p.ref);
    return [...new Set(DATA.conn.filter(c => refs.includes(c.ref)).map(c => c.pin))]; };

  // ---------------- A1 probe ----------------
  if (MODE === 'probe') {
    report.pinsSeen = {};
    const tmp = []; let x = -3000;
    for (const key of Object.keys(DATA.lib)) {
      const c = await create(key, x, -3000, 0); x += 600;
      if (!c) continue;
      tmp.push(c.getState_PrimitiveId());
      const ps = await pinsOf(c);
      const miss = wantsOf(key).filter(w => !findPin(ps, w));
      report.pinsSeen[key + ' ' + DATA.lib[key][0]] = (miss.length ? 'MISSING ' + miss.join(',') + ' | ' : 'OK | ') + ps.map(p => p.number + ':' + p.name).join(' ');
      if (miss.length) report.problems.push(key + ': pins not found: ' + miss.join(', '));
    }
    try { if (tmp.length) await eda.sch_PrimitiveComponent.delete(tmp); } catch (e) { report.problems.push('probe parts not deleted (far bottom-left) - delete them by hand'); }
    report.next = report.problems.length ? 'Send this report to Claude. Do not run A2 yet.' : 'All parts and pins found. Next: A2 on the empty page.';
    return report;
  }

  // ---------------- A2 draw ----------------
  if (MODE === 'draw') {
    // refuse a page that is not empty (the sheet frame does not count)
    // only parts with a designator count: the sheet frame / title block has none
    let nComp = 0, nWire = 0; const seen = [];
    try { for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
      const d = String(SG(c, 'Designator') || ''), t = String(SG(c, 'ComponentType') || ''), nm = String(SG(c, 'Name') || '');
      seen.push((d || '-') + '/' + (nm || '-') + '/' + (t || '-'));
      if (d) nComp++; } } catch (e) {}
    report.pageItems = seen;
    try { nWire = ((await eda.sch_PrimitiveWire.getAll()) || []).length; } catch (e) {}
    if (nComp || nWire) { report.problems.push('this page is not empty (' + nComp + ' parts, ' + nWire + ' wires: ' + seen.join(', ') + ') - Ctrl+A, Delete, then run A2 again. Nothing was placed.'); return report; }

    // the sheet frame: report what it says about itself (position / size), for diagnosis
    try { for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
      if (String(SG(c, 'Designator') || '')) continue;
      const st = {}; for (let o = c; o && o !== Object.prototype; o = Object.getPrototypeOf(o))
        for (const k of Object.getOwnPropertyNames(o)) if (k.startsWith('getState_') && !(k.slice(9) in st)) {
          try { const v = c[k](); if (v == null || typeof v !== 'object' || Array.isArray(v)) st[k.slice(9)] = v; } catch (e) {} }
      (report.frame = report.frame || []).push(st);
    } } catch (e) {}

    // 1a. measure every symbol: place one of each (key, rotation) far away, read pin offsets, delete again
    const shape = {}, tmpIds = [];
    for (const p of DATA.parts) {
      const k = p.key + '@' + (p.rot || 0); if (k in shape) continue;
      const c = await create(p.key, -20000, -20000, p.rot); if (!c) { shape[k] = null; continue; }
      tmpIds.push(c.getState_PrimitiveId());
      const ox = SG(c, 'X') ?? -20000, oy = SG(c, 'Y') ?? -20000;
      shape[k] = (await pinsOf(c)).map(q => Object.assign({}, q, { x: q.x - ox, y: q.y - oy }));
    }
    try { if (tmpIds.length) await eda.sch_PrimitiveComponent.delete(tmpIds); } catch (e) { report.problems.push('measuring parts left at (-20000,-20000) - delete them by hand'); }

    // 1b. footprint box of each part = its pins + stubs + room for the net name / power flag at the stub end
    const dirFor = (ps, pin) => {
      const xs = ps.map(q => q.x), ys = ps.map(q => q.y), eq = (a, b) => Math.abs(a - b) < 0.6;
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if (ps.length === 2) { const q = ps.find(z => z !== pin) || pin; const dx = pin.x - q.x, dy = pin.y - q.y;
        return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1]; }
      if (eq(x0, x1)) return [Math.sign(pin.x) || -1, 0];
      if (eq(y0, y1)) return [0, Math.sign(pin.y) || 1];
      if (eq(pin.x, x0)) return [-1, 0]; if (eq(pin.x, x1)) return [1, 0];
      return eq(pin.y, y1) ? [0, 1] : [0, -1];
    };
    const boxOf = p => {
      const ps = shape[p.key + '@' + (p.rot || 0)]; if (!ps || !ps.length) return null;
      const many = ps.length > 4, xs = [], ys = [];
      for (const q of ps) { xs.push(q.x); ys.push(q.y); }
      for (const cn of DATA.conn.filter(c => c.ref === p.ref)) {
        const pin = findPin(ps, cn.pin); if (!pin) continue;
        const d = dirFor(ps, pin);
        const pow = DATA.power.includes(cn.net) || DATA.ground.includes(cn.net);
        const reach = (many ? 80 : 30) + (pow ? 40 : 8 + 6 * cn.net.length);
        xs.push(pin.x + d[0] * reach + (d[0] ? 0 : 15)); xs.push(pin.x + (d[0] ? 0 : -15));
        ys.push(pin.y + d[1] * reach + (d[1] ? 0 : 8)); ys.push(pin.y + (d[1] ? 0 : -8));
      }
      const pad = 15;
      return { l: Math.min(...xs) - pad, r: Math.max(...xs) + pad, b: Math.min(...ys) - pad, t: Math.max(...ys) + pad };
    };
    // 1c. pack the design's rows (top to bottom, left to right) into the smallest standard sheet that holds them
    const rowsY = [...new Set(DATA.parts.map(p => p.y))].sort((a, b) => b - a);
    const rowParts = [];   // consecutive rows of 2-pin parts flow together as one stream
    for (const y of rowsY) {
      const row = DATA.parts.filter(p => p.y === y).sort((a, b) => a.x - b.x);
      const two = r => r.every(p => (shape[p.key + '@' + (p.rot || 0)] || []).length === 2);
      if (rowParts.length && two(row) && two(rowParts[rowParts.length - 1])) rowParts[rowParts.length - 1].push(...row);
      else rowParts.push(row);
    }
    const SHEETS = [['A4', 1169, 827], ['A3', 1654, 1169], ['A2', 2339, 1654], ['A1', 3311, 2339], ['A0', 4681, 3311]];
    const pack = W => {   // returns { pos: {ref: [x,y]}, w, h }
      const pos = {}; let yTop = 0, maxW = 0;
      for (const row of rowParts) {
        let x = 0, rowH = 0, line = [];
        const flush = () => { for (const [p, bx, px] of line) pos[p.ref] = [px - bx.l, yTop - bx.t]; yTop -= rowH + 25; maxW = Math.max(maxW, x); x = 0; rowH = 0; line = []; };
        for (const p of row) {
          const bx = boxOf(p) || { l: -20, r: 20, b: -20, t: 20 };
          const w = bx.r - bx.l, h = bx.t - bx.b;
          if (x && x + w > W) flush();
          line.push([p, bx, x]); x += w + 10; rowH = Math.max(rowH, h);
        }
        if (line.length) flush();
      }
      return { pos, w: maxW, h: -yTop };
    };
    let chosen = null;
    for (const [name, sw, sh] of SHEETS) {
      const W = sw - 120, H = sh - 120 - 110;          // margins + title block strip along the bottom
      const r = pack(W); if (r.w <= W && r.h <= H) { chosen = { name, sw, sh, ...r }; break; }
    }
    if (!chosen) { const [name, sw, sh] = SHEETS[SHEETS.length - 1]; chosen = { name, sw, sh, ...pack(sw - 120) }; report.problems.push('drawing is larger than A0'); }
    report.sheet = 'needs ' + chosen.name + ' or larger (drawing ' + Math.round(chosen.w) + ' x ' + Math.round(chosen.h) + ' units of 10 mil)';
    // the page's own frame: its name gives the size (e.g. NO_A4), its X/Y is the bottom-right corner
    const fr = (report.frame || []).find(f => /A[0-4]/i.test(String(f.Name || '')) && f.X != null && f.Y != null);
    const frSize = fr && SHEETS.find(s => s[0] === String(fr.Name).toUpperCase().match(/A[0-4]/)[0]);
    let offX, offY;
    if (frSize) {
      const [name, sw, sh] = frSize, W = sw - 120, H = sh - 120 - 110;
      const r = pack(W);   // pack to the frame's own width
      if (r.w > W || r.h > H) {
        report.problems.push('the page is ' + name + ' but the drawing ' + report.sheet + '. Set the sheet size to ' + chosen.name +
          ' or larger, then run A2 again. Nothing was placed.');
        return report;
      }
      chosen = { name, sw, sh, ...r };
      offX = snap10(fr.X - sw + 60 + (W - r.w) / 2);              // centred left-right inside the frame
      offY = snap10(fr.Y + 110 + 60 + H - (H - r.h) / 2);          // centred in the space above the title block
      report.sheet += '; placed inside the ' + name + ' frame';
    } else {   // no frame found: centre on the origin
      offX = snap10(-chosen.w / 2); offY = snap10(chosen.h / 2 + 55);
      report.sheet += '; no sheet frame found, centred on the origin';
    }
    for (const p of DATA.parts) if (chosen.pos[p.ref]) { p.x = snap10(chosen.pos[p.ref][0] + offX); p.y = snap10(chosen.pos[p.ref][1] + offY); }

    // 1d. place every part, read its pins
    const placed = {};
    for (const p of DATA.parts) {
      const c = await create(p.key, p.x, p.y, p.rot);
      if (!c) { report.problems.push(p.ref + ': not placed'); continue; }
      await setRef(c, p.ref); report.placed++;
      placed[p.ref] = { c, ps: await pinsOf(c), cx: SG(c, 'X'), cy: SG(c, 'Y') };
    }
    const allPins = [];
    for (const [ref, o] of Object.entries(placed)) for (const p of o.ps) allPins.push({ ref, number: p.number, x: p.x, y: p.y });

    // 2. a stub on every connected pin, pointing away from the part's origin; labels staggered (short / long) per side
    const failed = {};
    const onS = (px, py, [x1, y1, x2, y2]) => px >= Math.min(x1, x2) - 0.6 && px <= Math.max(x1, x2) + 0.6 && py >= Math.min(y1, y2) - 0.6 && py <= Math.max(y1, y2) + 0.6;
    for (const p of DATA.parts) {
      const o = placed[p.ref]; if (!o) continue;
      const rows = [];
      // direction out of the part: 2-pin parts along their axis; one column/row of pins away from the part origin;
      // otherwise (DIP) by the edge of the pin box the pin sits on
      const xs = o.ps.map(q => q.x), ys = o.ps.map(q => q.y), eq = (a, b) => Math.abs(a - b) < 0.6;
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const dirOf = pin => {
        if (o.ps.length === 2) { const q = o.ps.find(z => z !== pin) || pin; const dx = pin.x - q.x, dy = pin.y - q.y;
          return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1]; }
        if (eq(x0, x1)) return [Math.sign(pin.x - o.cx) || -1, 0];
        if (eq(y0, y1)) return [0, Math.sign(pin.y - o.cy) || 1];
        if (eq(pin.x, x0)) return [-1, 0]; if (eq(pin.x, x1)) return [1, 0];
        return eq(pin.y, y1) ? [0, 1] : [0, -1];
      };
      for (const cn of DATA.conn.filter(c => c.ref === p.ref)) {
        const pin = findPin(o.ps, cn.pin);
        if (!pin) { report.problems.push(p.ref + ' pin ' + cn.pin + ' (' + cn.net + ') not found - not drawn'); continue; }
        const dir = dirOf(pin);
        rows.push({ cn, pin, dir, side: dir.join(',') });
      }
      const many = o.ps.length > 4;
      for (const side of [...new Set(rows.map(r => r.side))]) {
        const mine = rows.filter(r => r.side === side).sort((a, b) => (b.pin.y - a.pin.y) || (a.pin.x - b.pin.x));
        mine.forEach((r, i) => {
          const len = many ? [30, 80][i % 2] : 30;
          r.ln = [r.pin.x, r.pin.y, snap10(r.pin.x + r.dir[0] * len), snap10(r.pin.y + r.dir[1] * len)];
        });
      }
      for (const r of rows) {
        const hit = allPins.filter(q => !(q.ref === p.ref && q.number === r.pin.number) && onS(q.x, q.y, r.ln));
        if (hit.length) { report.problems.push('stub ' + p.ref + '-' + r.cn.pin + ' ' + r.cn.net + ' would run over ' + hit.map(q => q.ref + '-' + q.number).join(', ') + ' - not drawn'); continue; }
        const pow = DATA.power.includes(r.cn.net) ? 'Power' : DATA.ground.includes(r.cn.net) ? 'Ground' : null;
        let w = null, err = '';
        try { w = await eda.sch_PrimitiveWire.create(r.ln, r.cn.net); } catch (e) { err = msg(e); }
        if (!w && pow) { try { w = await eda.sch_PrimitiveWire.create(r.ln); } catch (e) { err = err || msg(e); } }
        if (!w) {
          // retry without snapping: the stub keeps the pin's own coordinates exactly (off-grid pins)
          const len = Math.abs(r.ln[2] - r.ln[0]) + Math.abs(r.ln[3] - r.ln[1]) || 40;
          const ln2 = [r.pin.x, r.pin.y, r.pin.x + r.dir[0] * len, r.pin.y + r.dir[1] * len];
          try { w = await eda.sch_PrimitiveWire.create(ln2, r.cn.net); } catch (e) { err = err || msg(e); }
          if (w) { r.ln = ln2; report.offGrid = (report.offGrid || 0) + 1; }
        }
        if (!w) {
          (failed[p.ref] = failed[p.ref] || []).push(r.cn.pin);
          if (!report.firstFail) report.firstFail = { pin: p.ref + '-' + r.cn.pin, net: r.cn.net, line: r.ln, pinXY: [r.pin.x, r.pin.y],
            part: [o.cx, o.cy], error: err || '(create returned nothing)' };
          continue;
        }
        report.wires++;
        if (pow) {
          let f = null;
          const rot = r.dir[0] ? (r.dir[0] > 0 ? 270 : 90) : (r.dir[1] > 0 ? 0 : 180);
          try { f = await eda.sch_PrimitiveComponent.createNetFlag(pow, r.cn.net, r.ln[2], r.ln[3], pow === 'Ground' ? (rot + 180) % 360 : rot, false); } catch (e) {}
          if (!f) { try { f = await eda.sch_PrimitiveComponent.createNetFlag(pow, r.cn.net, r.ln[2], r.ln[3], 0, false); } catch (e) {} }
          if (f) report.flags++; else report.problems.push(r.cn.net + ' flag not placed at ' + p.ref + '-' + r.cn.pin + ' - add it at the stub end by hand');
        }
      }
    }

    for (const [ref, pins] of Object.entries(failed)) report.problems.push('wires failed on ' + ref + ' (' + pins.length + ' pins): ' + pins.join(','));

    // 3. read back: every signal net should now exist on some wire
    const want = [...new Set(DATA.conn.map(c => c.net))].filter(n => !DATA.power.includes(n) && !DATA.ground.includes(n));
    let have = [];
    for (let t = 0; t < 8; t++) {
      if (t) await new Promise(r => setTimeout(r, 400));
      let ws = []; try { ws = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
      have = ws.map(w => String(SG(w, 'Net') || ''));
      if (want.every(n => have.includes(n))) break;
    }
    const missing = want.filter(n => !have.includes(n));
    if (missing.length) report.problems.push('nets not found on any wire after drawing: ' + missing.slice(0, 30).join(', ') + (missing.length > 30 ? ' ...' : ''));
    report.expected = { parts: DATA.parts.length, pinConnections: DATA.conn.length, signalNets: want.length };
    report.next = report.problems.length ? 'Send this report to Claude.' : 'Done. Save, then Export > Netlist (Protel) and send it to Claude for the check.';
    return report;
  }

  // ---------------- A3 update the drawn schematic to the current design ----------------
  // For a page drawn by A2 from an older design. Compares the page with DATA and changes only what differs:
  //  - parts not in the design: their stubs (+ power flags at the stub ends) and the parts are deleted
  //  - every pin of a design part: a stub carrying the wrong net is deleted; a missing stub is drawn fresh from the pin
  //    (stubs are never re-drawn from a wire's stored line - that broke the DTL G8)
  // Parts that are in the design but not on the page are reported, not placed.
  if (MODE === 'sync') {
    report.changes = [];
    const near = (a, b) => Math.abs(a - b) < 0.6;
    const lineOf = w => { let ln = null; try { ln = w.getState_Line ? w.getState_Line() : w.line; } catch (e) {} return (Array.isArray(ln) ? ln : []).flat(3).filter(v => typeof v === 'number'); };
    let comps = [], wires = [];
    try { comps = (await eda.sch_PrimitiveComponent.getAll()) || []; } catch (e) {}
    try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) { report.problems.push('could not read the wires. Nothing was changed.'); return report; }
    const byRef = {}; for (const c of comps) { const d = String(SG(c, 'Designator') || ''); if (d) byRef[d] = c; }
    const design = new Set(DATA.parts.map(p => p.ref));
    const onPage = Object.keys(byRef), kept = onPage.filter(r => design.has(r)), gone = onPage.filter(r => !design.has(r));
    const missingParts = DATA.parts.map(p => p.ref).filter(r => !byRef[r]);
    if (kept.length < DATA.parts.length / 2) { report.problems.push('only ' + kept.length + ' of the ' + DATA.parts.length + ' design parts are on this page - wrong page? Nothing was changed.'); return report; }
    // 0. parts new in the design: measured, then placed in a block to the right of the drawing (move them afterwards)
    if (missingParts.length) {
      const allXY = []; for (const r of Object.keys(byRef)) for (const q of await pinsOf(byRef[r])) allXY.push(q);
      const xmax = allXY.length ? Math.max(...allXY.map(q => q.x)) : 0, ytop = allXY.length ? Math.max(...allXY.map(q => q.y)) : 0;
      const shapeOf = {};
      const W = 1200; let cx = 0, cy = 0, rowH = 0; const x0 = snap10(xmax + 250), y0 = snap10(ytop);
      for (const r of missingParts) {
        const p = DATA.parts.find(q => q.ref === r), k = p.key + '@' + (p.rot || 0);
        if (!(k in shapeOf)) { const t = await create(p.key, -20000, -20000, p.rot); if (!t) { shapeOf[k] = null; } else {
          const ox = SG(t, 'X') ?? -20000, oy = SG(t, 'Y') ?? -20000;
          shapeOf[k] = (await pinsOf(t)).map(q => ({ x: q.x - ox, y: q.y - oy }));
          try { await eda.sch_PrimitiveComponent.delete([t.getState_PrimitiveId()]); } catch (e) { report.problems.push('a measuring part was left at (-20000,-20000) - delete it'); } } }
        const ps = shapeOf[k]; if (!ps || !ps.length) { report.problems.push(r + ': could not be placed'); continue; }
        const nets = DATA.conn.filter(c => c.ref === r).map(c => c.net), m = 30 + 8 + 6 * Math.max(4, ...nets.map(n => n.length)) + 15;
        const l = Math.min(...ps.map(q => q.x)) - m, rr = Math.max(...ps.map(q => q.x)) + m, b = Math.min(...ps.map(q => q.y)) - m, t = Math.max(...ps.map(q => q.y)) + m;
        if (cx && cx + (rr - l) > W) { cx = 0; cy -= rowH + 20; rowH = 0; }
        const c = await create(p.key, snap10(x0 + cx - l), snap10(y0 + cy - t), p.rot);
        if (!c) { report.problems.push(r + ': not placed'); continue; }
        await setRef(c, r); byRef[r] = c; kept.push(r);
        cx += rr - l + 20; rowH = Math.max(rowH, t - b);
      }
      const added = missingParts.filter(r => byRef[r]);
      if (added.length) report.changes.push('added ' + added.length + ' parts to the right of the drawing (move them into place): ' + added.join(', '));
      const notAdded = missingParts.filter(r => !byRef[r]);
      if (notAdded.length) report.problems.push('in the design but not placed: ' + notAdded.join(', '));
    }
    const flags = comps.filter(c => !String(SG(c, 'Designator') || '') && !/sheet|frame/i.test(String(SG(c, 'ComponentType') || '') + String(SG(c, 'Name') || '')));
    const wEnds = wires.map(w => { const fl = lineOf(w); return { w, id: SG(w, 'PrimitiveId'), net: String(SG(w, 'Net') || ''),
      a: [fl[0], fl[1]], b: [fl[fl.length - 2], fl[fl.length - 1]], ok: fl.length >= 4 }; }).filter(e => e.ok);
    const atPin = pin => wEnds.filter(e => (near(e.a[0], pin.x) && near(e.a[1], pin.y)) || (near(e.b[0], pin.x) && near(e.b[1], pin.y)));
    const farEnd = (e, pin) => (near(e.a[0], pin.x) && near(e.a[1], pin.y)) ? e.b : e.a;
    const delW = new Set(), delF = new Set(), draw = [];
    const dropStub = (e, pin) => { delW.add(e.id); const f = farEnd(e, pin);
      for (const c of flags) if (near(SG(c, 'X'), f[0]) && near(SG(c, 'Y'), f[1])) delF.add(SG(c, 'PrimitiveId')); };
    // 1. parts that left the design
    for (const r of gone) { for (const pin of await pinsOf(byRef[r])) for (const e of atPin(pin)) dropStub(e, pin); }
    if (gone.length) report.changes.push('remove ' + gone.length + ' parts: ' + gone.join(', '));
    // 2. every pin of the design parts on the page
    const renamed = {};
    for (const r of kept) {
      const ps = await pinsOf(byRef[r]);
      const want = {}; for (const cn of DATA.conn.filter(c => c.ref === r)) { const pin = findPin(ps, cn.pin); if (pin) want[pin.number] = { net: cn.net, pin }; else report.problems.push(r + ' pin ' + cn.pin + ' not found'); }
      for (const pin of ps) {
        const w = want[pin.number], es = atPin(pin);
        // a power / ground stub may carry no name of its own (its flag names it)
        const same = (e, w) => e.net === w.net || (!e.net && (DATA.power.includes(w.net) || DATA.ground.includes(w.net)));
        const good = w && es.some(e => same(e, w));
        for (const e of es) if (!w || !same(e, w)) { dropStub(e, pin); if (w) renamed[e.net + ' -> ' + w.net] = (renamed[e.net + ' -> ' + w.net] || 0) + 1; else renamed[e.net + ' -> (none)'] = (renamed[e.net + ' -> (none)'] || 0) + 1; }
        if (w && !good) draw.push({ r, ps, pin, net: w.net });
      }
    }
    const nRen = Object.entries(renamed).map(([k, v]) => k + (v > 1 ? ' x' + v : ''));
    if (nRen.length) report.changes.push('stubs changed: ' + nRen.join(', '));
    // 3. apply: delete wires and flags, then parts, then draw the new stubs
    const del = async (api, ids, what) => { if (!ids.length) return; try { await api.delete(ids); } catch (e) { report.problems.push(what + ' not deleted: ' + msg(e)); } };
    await del(eda.sch_PrimitiveWire, [...delW], delW.size + ' wires');
    await del(eda.sch_PrimitiveComponent, [...delF], delF.size + ' power flags');
    await del(eda.sch_PrimitiveComponent, gone.map(r => SG(byRef[r], 'PrimitiveId')), gone.length + ' parts');
    let drawn = 0;
    for (const d of draw) {
      const xs = d.ps.map(q => q.x), ys = d.ps.map(q => q.y), eq = (a, b) => Math.abs(a - b) < 0.6;
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], pin = d.pin;
      const cx = SG(byRef[d.r], 'X'), cy = SG(byRef[d.r], 'Y');
      let dir;
      if (d.ps.length === 2) { const q = d.ps.find(z => z !== pin) || pin, dx = pin.x - q.x, dy = pin.y - q.y; dir = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1]; }
      else if (eq(x0, x1)) dir = [Math.sign(pin.x - cx) || -1, 0]; else if (eq(y0, y1)) dir = [0, Math.sign(pin.y - cy) || 1];
      else if (eq(pin.x, x0)) dir = [-1, 0]; else if (eq(pin.x, x1)) dir = [1, 0]; else dir = eq(pin.y, y1) ? [0, 1] : [0, -1];
      const len = 30, ln = [pin.x, pin.y, pin.x + dir[0] * len, pin.y + dir[1] * len];
      const pow = DATA.power.includes(d.net) ? 'Power' : DATA.ground.includes(d.net) ? 'Ground' : null;
      let w = null; try { w = await eda.sch_PrimitiveWire.create(ln, d.net); } catch (e) {}
      if (!w) { report.problems.push('stub not drawn: ' + d.r + '-' + pin.number + ' ' + d.net); continue; }
      drawn++;
      if (pow) { const rot = dir[0] ? (dir[0] > 0 ? 270 : 90) : (dir[1] > 0 ? 0 : 180);
        let f = null; try { f = await eda.sch_PrimitiveComponent.createNetFlag(pow, d.net, ln[2], ln[3], pow === 'Ground' ? (rot + 180) % 360 : rot, false); } catch (e) {}
        if (!f) report.problems.push(d.net + ' flag not placed at ' + d.r + '-' + pin.number); }
    }
    report.summary = { partsRemoved: gone.length, wiresDeleted: delW.size, flagsDeleted: delF.size, stubsDrawn: drawn };
    if (!gone.length && !delW.size && !draw.length) report.changes.push('nothing to change - the page already matches the design');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z (several steps).' : 'Done. Save, export the netlist (Protel) and send it to Claude for the check.';
    return report;
  }

  // ---------------- P1 PCB placement ----------------
  // Moves the 108 footprints into the rows of design.py PCB_ROWS on a 5 in wide board (top edge = front, LED row).
  // Each footprint kind is measured first (rotated 0/90/180/270 in place, pads read back) to pick the rotation that
  // gives the wanted orientation; boxes come from the real pad positions. Nothing else on the board is touched.
  if (MODE === 'pcb') {
    const P = eda.pcb_PrimitiveComponent, D = eda.pcb_Document, PC = DATA.pcb;
    if (!P) { report.problems.push('this is not a PCB - open the PCB editor and run ALU > P1 there. Nothing was changed.'); return report; }
    const r1 = v => Math.round(v * 10) / 10, snap5 = v => Math.round(v / 5) * 5;
    let all = []; try { all = (await P.getAll()) || []; } catch (e) { report.problems.push('could not read the PCB parts: ' + msg(e)); return report; }
    const byRef = {}; for (const c of all) { const d = String(SG(c, 'Designator') || ''); if (d) (byRef[d] = byRef[d] || []).push(c); }
    const refs = DATA.parts.map(p => p.ref), keyOf = {}; for (const p of DATA.parts) keyOf[p.ref] = p.key;
    const missing = refs.filter(r => !byRef[r]), dup = refs.filter(r => byRef[r] && byRef[r].length > 1);
    const extra = Object.keys(byRef).filter(d => !refs.includes(d));
    if (extra.length) report.notOurs = extra.length + ' parts not in the Rev 2 design, NOT moved: ' + extra.join(', ');
    if (missing.length || dup.length) {
      if (missing.length) report.problems.push('not on this PCB: ' + missing.join(', ') + ' - run Design > Update PCB from schematic first');
      if (dup.length) report.problems.push('more than one part named ' + dup.join(', ') + ' - delete the extra ones');
      report.problems.push('Nothing was changed.'); return report;
    }
    const comp = r => byRef[r][0], idOf = r => SG(comp(r), 'PrimitiveId');

    // board outline (layer 11): top-left corner; no outline -> 0,0
    let x0 = 0, yT = 0;
    try { for (const o of (await eda.pcb_PrimitivePolyline.getAll()) || []) {
      const L = SG(o, 'Layer'); if (!(L === 11 || String(L) === '11' || /OUTLINE/i.test(String(L)))) continue;
      const pg = SG(o, 'Polygon'); let src = null; try { src = pg && pg.getSource ? pg.getSource() : pg; } catch (e) {}
      if (Array.isArray(src) && src[0] === 'R') { x0 = Number(src[1]); yT = Number(src[2]); report.outlineWas = 'rectangle ' + JSON.stringify(src.slice(1, 5)); }
      else { const nums = (src || []).filter(v => typeof v === 'number'); const xs = nums.filter((v, i) => i % 2 === 0), ys = nums.filter((v, i) => i % 2 === 1);
        if (xs.length) { x0 = Math.min(...xs); yT = Math.max(...ys); report.outlineWas = r1((Math.max(...xs) - x0) / 1000) + ' x ' + r1((yT - Math.min(...ys)) / 1000) + ' in'; } }
      report.boardTopLeft = [r1(x0), r1(yT)]; break; } } catch (e) {}
    if (!report.boardTopLeft) report.boardTopLeft = 'no board outline found - placed from 0,0 (top-left)';

    let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('ALU P1 placement'); } catch (e) {}
    const mv = async (r, x, y, rot) => { const c = comp(r), id = idOf(r);
      try { if (await P.modify(id, { x, y, rotation: rot })) return true; } catch (e) {}
      try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(rot); await a.done(); return true; } catch (e) { return false; } };
    const fresh = async r => { const id = idOf(r); try { if (P.get) { const g = await P.get(id); if (g) return Array.isArray(g) ? g[0] : g; } } catch (e) {}
      try { return ((await P.getAll()) || []).find(q => SG(q, 'PrimitiveId') === id) || null; } catch (e) { return null; } };
    const padsRel = async r => { const c = await fresh(r); if (!c) return null; const cx = SG(c, 'X'), cy = SG(c, 'Y');
      let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(idOf(r))) || []; } catch (e) {}
      return ps.map(p => ({ n: String(SG(p, 'PadNumber') ?? SG(p, 'PinNumber') ?? ''), x: SG(p, 'X') - cx, y: SG(p, 'Y') - cy })); };

    // 1. measure each footprint kind: rotation for the wanted orientation, and its box (pads + margin, at least MIN_BOX)
    const KIND = {}, PADM = 45;
    for (const key of [...new Set(refs.map(r => keyOf[r]))]) {
      const rep = refs.find(r => keyOf[r] === key), c0 = await fresh(rep);
      const want = PC.orient[key] || 'any', home = [SG(c0, 'X'), SG(c0, 'Y'), SG(c0, 'Rotation') || 0];
      let pick = null, relaxed = null; const seen = [];
      for (const rot of [0, 90, 180, 270]) {
        if (!(await mv(rep, home[0], home[1], rot))) { report.problems.push(rep + ': could not be rotated (locked or grouped?)'); break; }
        const ps = await padsRel(rep); if (!ps || !ps.length) continue;
        const xs = ps.map(p => p.x), ys = ps.map(p => p.y), [mnx, mxx, mny, mxy] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        const p1 = ps.find(p => p.n === '1') || ps[0], near = (a, b) => Math.abs(a - b) < 1, sx = mxx - mnx, sy = mxy - mny;
        const ok = want === 'dip' ? sx > sy && near(p1.x, mnx) && near(p1.y, mny)
          : want === 'vert' ? sy > sx && near(p1.y, mxy)
          : want === 'horiz' ? sx > sy && near(p1.x, mnx) : rot === 0;
        seen.push(rot + ':' + (ok ? 'yes' : 'no'));
        if (ok) { pick = { rot, ps, mnx, mxx, mny, mxy }; break; }
        if (want === 'dip' && !relaxed && sx > sy && near(p1.x, mnx)) relaxed = { rot, ps, mnx, mxx, mny, mxy };
      }
      if (!pick && relaxed) { pick = relaxed; await mv(rep, home[0], home[1], relaxed.rot);
        report.problems.push(key + ': pin 1 can only be upper-left (footprint numbering) - placed horizontal with pin 1 at the left'); }
      if (!pick) { const ps = await padsRel(rep) || [{ x: 0, y: 0 }]; const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
        pick = { rot: 0, ps, mnx: Math.min(...xs), mxx: Math.max(...xs), mny: Math.min(...ys), mxy: Math.max(...ys) };
        report.problems.push(key + ': no rotation gives "' + want + '" (' + seen.join(' ') + ') - placed at rotation 0, check it'); }
      let b = { l: pick.mnx - PADM, r: pick.mxx + PADM, b: pick.mny - PADM, t: pick.mxy + PADM };
      const mb = PC.minBox[key];
      if (mb) { const cx = (b.l + b.r) / 2, cy = (b.b + b.t) / 2;
        if (b.r - b.l < mb[0]) { b.l = cx - mb[0] / 2; b.r = cx + mb[0] / 2; } if (b.t - b.b < mb[1]) { b.b = cy - mb[1] / 2; b.t = cy + mb[1] / 2; } }
      KIND[key] = { rot: pick.rot, box: b };
    }

    // 2. lay the rows out: x from the left margin, y downwards from the top edge (Y is up on the canvas)
    const W = PC.width - 2 * PC.margin, plan = {}, boxes = [];
    let yTop = yT - PC.margin;
    const put = (r, left, top) => { const k = KIND[keyOf[r]], b = k.box;
      const x = snap5(left - b.l), y = snap5(top - b.t);
      plan[r] = { x, y, rot: k.rot, cx: x + (b.l + b.r) / 2 };
      boxes.push({ r, l: x + b.l, rr: x + b.r, b: y + b.b, t: y + b.t }); };
    for (const row of PC.rows) {
      if (row.under) {
        let h = 0;
        for (const [r, partner] of Object.entries(row.under)) {
          const k = KIND[keyOf[r]], w = k.box.r - k.box.l; h = Math.max(h, k.box.t - k.box.b);
          put(r, plan[partner].cx - w / 2, yTop);
        }
        yTop -= h + PC.rowGap; continue;
      }
      // split into lines that fit W; '|' = wider gap between groups
      const lines = [[]]; let x = 0;
      for (const r of row.parts) {
        if (r === '|') { if (lines[lines.length - 1].length) { x += row.sep ?? 2 * PC.gap; lines[lines.length - 1].push('|'); } continue; }
        const k = KIND[keyOf[r]], w = k.box.r - k.box.l, g = row.gap ?? PC.gap;
        if (x && x + w > W) { lines.push([]); x = 0; }
        lines[lines.length - 1].push(r); x += w + g;
      }
      for (const line of lines) {
        const g = row.gap ?? PC.gap; let w = 0, h = 0;
        for (const r of line) { if (r === '|') { w += row.sep ?? 2 * PC.gap; continue; } const k = KIND[keyOf[r]]; w += k.box.r - k.box.l + g; h = Math.max(h, k.box.t - k.box.b); }
        w -= g; let left = x0 + PC.margin + Math.max(0, (W - w) / 2);           // centred on the board
        for (const r of line) { if (r === '|') { left += row.sep ?? 2 * PC.gap; continue; } const k = KIND[keyOf[r]]; put(r, left, yTop); left += k.box.r - k.box.l + g; }
        yTop -= h + PC.rowGap;
      }
    }
    // overlap / width sanity before moving anything
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], c = boxes[j];
      if (a.l < c.rr - 1 && c.l < a.rr - 1 && a.b < c.t - 1 && c.b < a.t - 1) report.problems.push('plan overlap ' + a.r + ' / ' + c.r);
    }
    const tooWide = boxes.filter(b => b.l < x0 + 1 || b.rr > x0 + PC.width - 1).map(b => b.r);
    if (tooWide.length) report.problems.push('past the 5 in width: ' + tooWide.join(', '));

    // 3. move
    let moved = 0; const failedMv = [];
    for (const r of refs) { const p = plan[r]; if (await mv(r, p.x, p.y, p.rot)) moved++; else failedMv.push(r); }
    if (failedMv.length) report.problems.push('could not move (locked or grouped? select them, right-click > Unlock / Ungroup, run P1 again): ' + failedMv.join(', '));
    try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z' : 'Ctrl+Z, step by step'; } catch (e) {}
    report.placed = moved;
    const bottom = Math.min(...boxes.map(b => b.b)) - PC.margin, depth = yT - bottom;
    report.boardNeeded = (PC.width / 1000).toFixed(2) + ' x ' + (depth / 1000).toFixed(2) + ' in (' + Math.round(PC.width * 0.0254) + ' x ' + Math.round(depth * 0.0254) +
      ' mm): top-left at the outline corner, set the outline depth to this';
    report.rotations = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, v.rot]));
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. Resize the board outline to boardNeeded, then route. Undo: Ctrl+Z.';
    return report;
  }

  // P2 (shrinkCheck, changes nothing) / P3 (shrink): board 5 x 7 in -> 5 x 4 in. The top edge stays; the bottom edge moves up 3 in.
  // Stay put: P4, the outline's top edge, and every NON-design object (tooling / mounting hole, free pad, text, graphic) in the
  // top 3 in strip (moved north it would leave the board). Everything else moves north (+Y) by 3 in, as one undo step.
  // Refused (nothing changed) when a design part or a track in the top strip would end above the top edge.
  if (MODE === 'shrinkCheck' || MODE === 'shrink') {
    const APPLY = MODE === 'shrink', DY = 3000, OLD_H = 7000, NEW_H = 4000, W = 5000, TOL = 25;
    const P = eda.pcb_PrimitiveComponent, D = eda.pcb_Document;
    if (!P) { report.problems.push('this is not a PCB - open the PCB editor and run ALU > P2 / P3 there. Nothing was changed.'); return report; }
    delete report.placed; delete report.wires; delete report.flags;
    const r1 = v => Math.round(v * 10) / 10, idOf = o => SG(o, 'PrimitiveId'), inch = v => (v / 1000).toFixed(2);
    const isOutline = L => L === 11 || String(L) === '11' || /OUTLINE/i.test(String(L));
    const getAll = async cls => { const C = eda[cls]; if (!C || !C.getAll) return []; try { return (await C.getAll()) || []; } catch (e) { report.problems.push('could not read ' + cls + ': ' + msg(e)); return []; } };
    const polyOf = o => { for (const k of ['Polygon', 'ComplexPolygon']) { const pg = SG(o, k); if (pg == null) continue;
      let src = pg; try { if (pg.getSource) src = pg.getSource(); } catch (e) {} return { k, src }; } return null; };
    // index pairs (x, y) of a polygon source: [x, y, 'L', x, y, ..., 'ARC', angle, x, y], ['R', x, y, w, h, ...], ['CIRCLE', x, y, r]
    const pairs = src => { if (!Array.isArray(src)) return null;
      if (src[0] === 'R' || src[0] === 'CIRCLE') return [[1, 2]];
      const out = []; let i = 0;
      while (i < src.length) { const t = src[i];
        if (typeof t === 'string') { i += (t === 'ARC' || t === 'CARC') ? 2 : 1; continue; }
        if (typeof t !== 'number' || typeof src[i + 1] !== 'number') return null;
        out.push([i, i + 1]); i += 2; }
      return out.length ? out : null; };
    const isComplex = src => Array.isArray(src) && Array.isArray(src[0]);
    const mapSrc = (src, f) => { if (isComplex(src)) { const subs = src.map(s => mapSrc(s, f)); return subs.includes(null) ? null : subs; }
      const pp = pairs(src); if (!pp) return null; const n = src.slice();
      for (const [ix, iy] of pp) { const [x, y] = f(n[ix], n[iy]); n[ix] = x; n[iy] = y; } return n; };
    const ptsOf = src => { const out = []; mapSrc(src, (x, y) => { out.push([x, y]); return [x, y]; }); return out; };
    const boxOf = src => { if (isComplex(src)) { const bs = src.map(boxOf); return { yT: Math.max(...bs.map(q => q.yT)), yB: Math.min(...bs.map(q => q.yB)) }; }
      if (src[0] === 'R') { const y = Number(src[2]), ah = Math.abs(Number(src[4])); return RTOP ? { yT: y, yB: y - ah } : { yT: y + ah, yB: y }; }
      const ys = ptsOf(src).map(p => p[1]); return { yT: Math.max(...ys), yB: Math.min(...ys) }; };
    const shortSrc = (src, mid) => { if (isComplex(src)) { const subs = src.map(q => shortSrc(q, mid)); return subs.includes(null) ? null : subs; }
      if (src[0] === 'R') { const n = src.slice(), h = Number(src[4]), ah = Math.abs(h); if (ah <= DY) return null;
        if (!RTOP) n[2] = Number(src[2]) + DY; n[4] = Math.sign(h || 1) * (ah - DY); return n; }
      return mapSrc(src, (x, y) => y < mid ? [x, y + DY] : [x, y]); };

    // --- P4 and the outline
    const comps = await getAll('pcb_PrimitiveComponent');
    const p4 = comps.find(c => String(SG(c, 'Designator') || '') === 'P4');
    if (!p4) { report.problems.push('P4 is not on this PCB. Nothing was changed.'); return report; }
    const p4y = SG(p4, 'Y');
    const polylines = await getAll('pcb_PrimitivePolyline'), lines = await getAll('pcb_PrimitiveLine'), arcs = await getAll('pcb_PrimitiveArc');
    const outPolys = polylines.filter(o => isOutline(SG(o, 'Layer'))), outSegs = [...lines, ...arcs].filter(o => isOutline(SG(o, 'Layer')));
    let ol = null, RTOP = true;   // ol = { x0, x1, yT, yB, how, next() }; RTOP: an 'R' source stores its top-left corner
    const fromPts = ps => { const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), yT: Math.max(...ys), yB: Math.min(...ys) }; };
    const cands = [];
    for (const o of outPolys) { const pg = polyOf(o); if (!pg) continue; const s = pg.src;
      if (Array.isArray(s) && s[0] === 'R') {
        const x = Number(s[1]), y = Number(s[2]), w = Number(s[3]), h = Number(s[4]), ah = Math.abs(h);
        const topIsY = Math.abs(p4y - y) <= Math.abs(p4y - (y + ah));      // P4 sits at the top edge: tells which corner (x, y) is
        cands.push({ o, pg, x0: Math.min(x, x + w), x1: Math.max(x, x + w), yT: topIsY ? y : y + ah, yB: topIsY ? y - ah : y,
          how: 'rectangle, (x, y) = ' + (topIsY ? 'top' : 'bottom') + '-left corner (found from P4)',
          next: () => { const n = s.slice(); if (!topIsY) n[2] = y + (ah - NEW_H); n[4] = Math.sign(h || 1) * NEW_H; return n; } });
      } else { const ps = ptsOf(s); if (!ps.length) continue; const b = fromPts(ps);
        cands.push(Object.assign(b, { o, pg, how: 'polyline, ' + ps.length + ' points',
          next: () => mapSrc(s, (px, py) => py < b.yT - OLD_H / 2 ? [px, py + DY] : [px, py]) })); } }
    const sized = c => Math.abs((c.x1 - c.x0) - W) <= TOL && (Math.abs((c.yT - c.yB) - OLD_H) <= TOL || Math.abs((c.yT - c.yB) - NEW_H) <= TOL);
    const good = cands.filter(sized);
    if (good.length === 1) { ol = good[0]; if (/bottom-left/.test(ol.how)) RTOP = false; }
    else if (good.length > 1) { report.problems.push('more than one 5 in wide board outline on the outline layer - delete the extra one. Nothing was changed.'); return report; }
    else if (outSegs.length) {   // outline drawn as separate lines / arcs
      const ps = []; for (const o of outSegs) { ps.push([SG(o, 'StartX'), SG(o, 'StartY')], [SG(o, 'EndX'), SG(o, 'EndY')]); }
      const b = fromPts(ps.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1])));
      if (sized(b)) ol = Object.assign(b, { segs: outSegs, how: outSegs.length + ' outline lines / arcs' });
    }
    if (!ol) { report.problems.push('no 5 x 7 in board outline found (outline layer: ' + cands.map(c => inch(c.x1 - c.x0) + ' x ' + inch(c.yT - c.yB) + ' in').join(', ') +
      (outSegs.length ? ', ' + outSegs.length + ' loose segments' : '') + '). Nothing was changed.'); return report; }
    report.outlineWas = inch(ol.x1 - ol.x0) + ' x ' + inch(ol.yT - ol.yB) + ' in (' + ol.how + ')';
    if (Math.abs((ol.yT - ol.yB) - NEW_H) <= TOL) { report.problems.push('the board is already 5 x 4 in - nothing to do. Nothing was changed.'); return report; }
    const yT = ol.yT, yCut = yT - DY, xIn = x => x >= ol.x0 - TOL && x <= ol.x1 + TOL;

    // --- plan
    const designRefs = new Set(DATA.parts.map(p => p.ref)), compPad = new Set(), K = (x, y) => Math.round(x) + ',' + Math.round(y);
    const plan = [], stay = [], offTop = [], skipped = [], shortened = [];
    for (const c of comps) {
      const d = String(SG(c, 'Designator') || ''), id = idOf(c), x = SG(c, 'X'), y = SG(c, 'Y');
      let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(id)) || []; } catch (e) {}
      const ys = ps.map(p => SG(p, 'Y')).filter(Number.isFinite); for (const p of ps) compPad.add(K(SG(p, 'X'), SG(p, 'Y')));
      const name = d || ('part at ' + r1(x) + ', ' + r1(y));
      if (c === p4) { stay.push('P4'); continue; }
      if (designRefs.has(d)) { if (Math.max(y, ...ys) + DY > yT + TOL) offTop.push(d); plan.push({ t: 'part', cls: 'pcb_PrimitiveComponent', o: c, name }); continue; }
      if (y > yCut) stay.push(name + ' (not in the design, top strip)'); else plan.push({ t: 'part', cls: 'pcb_PrimitiveComponent', o: c, name });
    }
    // free objects: copper with a net always moves (refused if it would leave the board); the rest by the top-strip rule
    const decide = (rec, y, hasNet, name) => {
      if (hasNet) { if (y + DY > yT + TOL) offTop.push(name); plan.push(rec); }
      else if (y > yCut) stay.push(name + ' (top strip)'); else plan.push(rec); };
    const netOf = o => String(SG(o, 'Net') || '');
    for (const o of await getAll('pcb_PrimitivePad')) { const x = SG(o, 'X'), y = SG(o, 'Y');
      if (compPad.has(K(x, y))) continue;                               // a pad of a footprint: it moves with its part
      decide({ t: 'pad', cls: 'pcb_PrimitivePad', o, y0: y }, y, !!netOf(o), 'pad/hole at ' + r1(x) + ', ' + r1(y)); }
    for (const o of await getAll('pcb_PrimitiveVia')) { const x = SG(o, 'X'), y = SG(o, 'Y');
      decide({ t: 'via', cls: 'pcb_PrimitiveVia', o, y0: y }, y, !!netOf(o), 'via at ' + r1(x) + ', ' + r1(y)); }
    for (const o of await getAll('pcb_PrimitiveString')) { const x = SG(o, 'X'), y = SG(o, 'Y');
      decide({ t: 'text', cls: 'pcb_PrimitiveString', o, y0: y }, y, false, 'text "' + String(SG(o, 'Text') || '').slice(0, 20) + '" at ' + r1(x) + ', ' + r1(y)); }
    for (const cls of ['pcb_PrimitiveImage', 'pcb_PrimitiveObject']) for (const o of await getAll(cls)) { const y = SG(o, 'Y');
      if (Number.isFinite(y)) decide({ t: 'graphic', cls, o, y0: y }, y, false, cls.slice(13) + ' at ' + r1(SG(o, 'X')) + ', ' + r1(y)); }
    for (const [cls, list] of [['pcb_PrimitiveLine', lines], ['pcb_PrimitiveArc', arcs]]) for (const o of list) {
      if (isOutline(SG(o, 'Layer'))) continue;
      const sy = SG(o, 'StartY'), ey = SG(o, 'EndY'); if (!Number.isFinite(sy) || !Number.isFinite(ey)) continue;
      decide({ t: netOf(o) ? 'track' : 'line', cls, o, y0: sy }, Math.max(sy, ey), !!netOf(o), cls.slice(13).toLowerCase() + ' at y ' + r1(sy)); }
    for (const [cls, list] of [['pcb_PrimitivePolyline', polylines], ['pcb_PrimitiveFill', await getAll('pcb_PrimitiveFill')],
      ['pcb_PrimitiveRegion', await getAll('pcb_PrimitiveRegion')], ['pcb_PrimitivePour', await getAll('pcb_PrimitivePour')]]) for (const o of list) {
      if (isOutline(SG(o, 'Layer')) && o === ol.o) continue;
      const pg = polyOf(o), ps = pg ? ptsOf(pg.src) : [];
      if (!ps.length) { skipped.push(cls.slice(13) + ' ' + idOf(o) + ' (shape not readable)'); continue; }
      const b = boxOf(pg.src), name = cls.slice(13).toLowerCase() + ' on layer ' + SG(o, 'Layer') + ' at y ' + r1(b.yT) + '..' + r1(b.yB);
      // a board-size shape (pour / plane / frame) reaching from the top strip into the lower board: keep its top, bring its bottom up 3 in
      if (b.yT > yCut && b.yB < yCut && b.yT - b.yB > DY) { plan.push({ t: 'shortened', cls, o, pg, mid: (b.yT + b.yB) / 2 }); shortened.push(name); continue; }
      decide({ t: 'shape', cls, o, pg }, b.yT, !!netOf(o), name); }
    const dims = await getAll('pcb_PrimitiveDimension'); if (dims.length) skipped.push(dims.length + ' dimension(s) - redo by hand');

    const count = {}; for (const p of plan) count[p.t] = (count[p.t] || 0) + 1;
    report.boardTop = r1(yT); report.newBoard = inch(ol.x1 - ol.x0) + ' x ' + inch(NEW_H) + ' in, same top edge';
    report[APPLY ? 'moving' : 'wouldMove'] = count; report.staying = stay;
    if (shortened.length) report[APPLY ? 'shortening' : 'wouldShorten'] = shortened.map(n => n + ' (top kept, bottom up 3 in)');
    if (skipped.length) report.notHandled = skipped;
    if (offTop.length) { report.problems.push('these would end above the top edge after the 3 in move - move them into the lower 4 in first (P4 and the top holes may stay): ' +
      offTop.join(', ') + '. Nothing was changed.'); return report; }
    if (!APPLY) { report.next = 'Nothing was changed. If the lists look right, run P3.'; return report; }

    // --- apply (one undo step)
    let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('ALU P3 shrink board'); } catch (e) {}
    const mod = async (cls, o, props) => { const C = eda[cls];
      try { if (await C.modify(idOf(o), props)) return true; } catch (e) {}
      try { const a = o.toAsync(); for (const [k, v] of Object.entries(props)) a['setState_' + k[0].toUpperCase() + k.slice(1)](v); await a.done(); return true; } catch (e) { return false; } };
    const mkPoly = (pg, src) => { const M = eda.pcb_MathPolygon;
      try { if (M) { const f = pg.k === 'ComplexPolygon' ? M.createComplexPolygon : M.createPolygon; if (f) { const r = f.call(M, src); if (r) return r; } } } catch (e) {}
      return src; };
    const polyProp = (pg, src) => ({ [pg.k === 'ComplexPolygon' ? 'complexPolygon' : 'polygon']: mkPoly(pg, src) });
    const failed = [];
    // 1. outline
    if (ol.segs) { for (const o of ol.segs) { const sx = SG(o, 'StartX'), sy = SG(o, 'StartY'), ex = SG(o, 'EndX'), ey = SG(o, 'EndY'), lo = v => v < yT - OLD_H / 2 ? v + DY : v;
        if (!(await mod(o.getState_ArcAngle ? 'pcb_PrimitiveArc' : 'pcb_PrimitiveLine', o, { startX: sx, startY: lo(sy), endX: ex, endY: lo(ey) }))) failed.push('outline segment'); } }
    else if (!(await mod('pcb_PrimitivePolyline', ol.o, polyProp(ol.pg, ol.next())))) failed.push('board outline');
    // 2. parts (their pads, designators and attached text go with them)
    const snap = new Map(); for (const p of plan) if (p.t !== 'part' && p.t !== 'shape') snap.set(p, p.y0);
    let moved = 0;
    for (const p of plan.filter(p => p.t === 'part')) { if (await mod(p.cls, p.o, { x: SG(p.o, 'X'), y: SG(p.o, 'Y') + DY })) moved++; else failed.push(p.name); }
    // 3. everything else; skip what already moved with its part
    const now = {}; for (const cls of new Set(plan.filter(p => p.t !== 'part').map(p => p.cls))) {
      now[cls] = new Map(); for (const o of await getAll(cls)) now[cls].set(idOf(o), o); }
    let rode = 0;
    for (const p of plan.filter(p => p.t !== 'part')) {
      const o = (now[p.cls] && now[p.cls].get(idOf(p.o))) || p.o;
      if (p.t === 'shortened') { const pg = polyOf(o) || p.pg, src = shortSrc(pg.src, p.mid);
        if (src && await mod(p.cls, o, polyProp(pg, src))) moved++; else failed.push('shorten ' + p.cls.slice(13) + ' ' + idOf(o)); continue; }
      if (p.t === 'shape') { const pg = polyOf(o) || p.pg, src = mapSrc(pg.src, (x, y) => [x, y + DY]);
        if (src && await mod(p.cls, o, polyProp(pg, src))) moved++; else failed.push(p.cls.slice(13) + ' ' + idOf(o)); continue; }
      if (p.t === 'track' || p.t === 'line') { const sy = SG(o, 'StartY');
        if (Math.abs(sy - snap.get(p)) > 1) { rode++; continue; }
        if (await mod(p.cls, o, { startX: SG(o, 'StartX'), startY: sy + DY, endX: SG(o, 'EndX'), endY: SG(o, 'EndY') + DY })) moved++; else failed.push(p.t + ' at y ' + r1(sy)); continue; }
      const y = SG(o, 'Y'); if (Math.abs(y - snap.get(p)) > 1) { rode++; continue; }
      if (await mod(p.cls, o, { x: SG(o, 'X'), y: y + DY })) moved++; else failed.push(p.t + ' at ' + r1(SG(o, 'X')) + ', ' + r1(y));
    }
    try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z' : 'Ctrl+Z, step by step'; } catch (e) {}
    report.moved = moved; if (rode) report.movedWithTheirPart = rode;
    // re-read the outline
    try { if (!ol.segs) { const o2 = (await getAll('pcb_PrimitivePolyline')).find(o => idOf(o) === idOf(ol.o)), pg = o2 && polyOf(o2);
      if (pg) { const s = pg.src; let h;
        if (Array.isArray(s) && s[0] === 'R') h = Math.abs(Number(s[4])); else { const b = fromPts(ptsOf(s)); h = b.yT - b.yB; if (Math.abs(b.yT - yT) > TOL) failed.push('outline top edge moved to ' + r1(b.yT)); }
        report.outlineNow = inch(ol.x1 - ol.x0) + ' x ' + inch(h) + ' in';
        if (Math.abs(h - NEW_H) > TOL) failed.push('outline is ' + inch(h) + ' in deep, not 4.00 - resize it by hand'); } } } catch (e) {}
    if (failed.length) report.problems.push('not changed (locked or grouped? right-click > Unlock / Ungroup, Ctrl+Z, run P3 again): ' + failed.join(', '));
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. Rebuild all copper pours, check the board, then DRC. Dimensions: redo by hand. Silkscreen note for LED29-36 still to add. Undo: Ctrl+Z.';
    return report;
  }

  // P6 (layout, changes nothing): lists every part, free pad / hole, via, text, graphic, fill and the outline with its position and
  // extent, as CSV (saved as a file, else copied to the clipboard, else the console). Marks what lies outside a 4 x 4 in square that
  // keeps the outline's NW corner. Input for the 5 x 4 -> 4 x 4 in move plan.
  if (MODE === 'layout') {
    const P = eda.pcb_PrimitiveComponent, NEW = 4000;
    if (!P) { report.problems.push('this is not a PCB - open the PCB editor and run ALU > P6 there.'); return report; }
    delete report.placed; delete report.wires; delete report.flags;
    const r0 = v => Number.isFinite(v) ? Math.round(v) : '', idOf = o => SG(o, 'PrimitiveId');
    const isOutline = L => L === 11 || String(L) === '11' || /OUTLINE/i.test(String(L));
    const getAll = async cls => { const C = eda[cls]; if (!C || !C.getAll) return []; try { return (await C.getAll()) || []; } catch (e) { report.problems.push('could not read ' + cls + ': ' + msg(e)); return []; } };
    const polyOf = o => { for (const k of ['Polygon', 'ComplexPolygon']) { const pg = SG(o, k); if (pg == null) continue;
      let src = pg; try { if (pg.getSource) src = pg.getSource(); } catch (e) {} return src; } return null; };
    const flat = src => { const out = []; const walk = s => { if (!Array.isArray(s)) return; if (Array.isArray(s[0])) { s.forEach(walk); return; }
        if (s[0] === 'R') { const x = +s[1], y = +s[2], w = +s[3], h = +s[4]; out.push([x, y], [x + w, y - Math.abs(h)]); return; }   // 'R' = top-left corner, height down
        if (s[0] === 'CIRCLE') { const x = +s[1], y = +s[2], r = +s[3]; out.push([x - r, y - r], [x + r, y + r]); return; }
        let i = 0; while (i < s.length) { const t = s[i]; if (typeof t === 'string') { i += (t === 'ARC' || t === 'CARC') ? 2 : 1; continue; }
          if (typeof t === 'number' && typeof s[i + 1] === 'number') { out.push([t, s[i + 1]]); i += 2; } else i++; } };
      walk(src); return out; };
    const box = ps => { const xs = ps.map(p => p[0]).filter(Number.isFinite), ys = ps.map(p => p[1]).filter(Number.isFinite);
      return xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null; };

    // outline: the 5 in wide shape on the outline layer
    let ob = null; const polylines = await getAll('pcb_PrimitivePolyline');
    for (const o of polylines) { if (!isOutline(SG(o, 'Layer'))) continue; const b = box(flat(polyOf(o)));
      if (b && (!ob || (b[2] - b[0]) * (b[3] - b[1]) > (ob[2] - ob[0]) * (ob[3] - ob[1]))) ob = b; }
    if (!ob) { const segs = [...await getAll('pcb_PrimitiveLine'), ...await getAll('pcb_PrimitiveArc')].filter(o => isOutline(SG(o, 'Layer')));
      ob = box(segs.flatMap(o => [[SG(o, 'StartX'), SG(o, 'StartY')], [SG(o, 'EndX'), SG(o, 'EndY')]])); }
    if (!ob) { report.problems.push('no board outline found on the outline layer.'); return report; }
    const X0 = ob[0], YT = ob[3], X1 = X0 + NEW, YB = YT - NEW;   // the 4 x 4 in square, NW corner kept
    const outside = b => b && (b[0] < X0 - 1 || b[2] > X1 + 1 || b[1] < YB - 1 || b[3] > YT + 1);
    const rows = [['kind', 'name', 'x', 'y', 'rot', 'layer', 'xmin', 'ymin', 'xmax', 'ymax', 'net', 'out4x4', 'id']];
    const add = (kind, name, x, y, rot, layer, b, net, o) => rows.push([kind, name, r0(x), r0(y), r0(rot), layer == null ? '' : layer,
      ...(b ? b.map(r0) : ['', '', '', '']), net || '', outside(b || [x, y, x, y]) ? 'OUT' : '', idOf(o) || '']);

    const compPad = new Set(), K = (x, y) => Math.round(x) + ',' + Math.round(y);
    for (const c of await getAll('pcb_PrimitiveComponent')) {
      let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(idOf(c))) || []; } catch (e) {}
      const pts = ps.map(p => [SG(p, 'X'), SG(p, 'Y')]); pts.forEach(p => compPad.add(K(p[0], p[1])));
      const x = SG(c, 'X'), y = SG(c, 'Y'); if (!pts.length) pts.push([x, y]);
      add('part', String(SG(c, 'Designator') || ''), x, y, SG(c, 'Rotation'), SG(c, 'Layer'), box(pts), '', c); }
    for (const o of await getAll('pcb_PrimitivePad')) { const x = SG(o, 'X'), y = SG(o, 'Y'); if (compPad.has(K(x, y))) continue;
      add('pad', 'pad/hole', x, y, SG(o, 'Rotation'), SG(o, 'Layer'), [x, y, x, y], SG(o, 'Net'), o); }
    for (const o of await getAll('pcb_PrimitiveVia')) { const x = SG(o, 'X'), y = SG(o, 'Y'); add('via', 'via', x, y, '', '', [x, y, x, y], SG(o, 'Net'), o); }
    for (const o of await getAll('pcb_PrimitiveString')) { const x = SG(o, 'X'), y = SG(o, 'Y');
      add('text', String(SG(o, 'Text') || '').replace(/[\r\n,"]+/g, ' ').slice(0, 40), x, y, SG(o, 'Rotation'), SG(o, 'Layer'), [x, y, x, y], '', o); }
    for (const cls of ['pcb_PrimitiveImage', 'pcb_PrimitiveObject']) for (const o of await getAll(cls)) {
      const x = SG(o, 'X'), y = SG(o, 'Y'), w = SG(o, 'Width'), h = SG(o, 'Height');
      const b = Number.isFinite(w) && Number.isFinite(h) ? [x, y - h, x + w, y] : [x, y, x, y];
      add(cls.slice(13).toLowerCase(), String(SG(o, 'FileName') || SG(o, 'Name') || '').replace(/[,"]+/g, ' ').slice(0, 40), x, y, SG(o, 'Rotation'), SG(o, 'Layer'), b, '', o); }
    for (const [cls, list] of [['pcb_PrimitiveFill', await getAll('pcb_PrimitiveFill')], ['pcb_PrimitiveRegion', await getAll('pcb_PrimitiveRegion')],
      ['pcb_PrimitivePour', await getAll('pcb_PrimitivePour')], ['pcb_PrimitivePolyline', polylines]]) for (const o of list) {
      const b = box(flat(polyOf(o))); if (!b) continue;
      add(cls.slice(13).toLowerCase(), isOutline(SG(o, 'Layer')) ? 'outline' : '', (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, '', SG(o, 'Layer'), b, SG(o, 'Net'), o); }
    const nTrack = (await getAll('pcb_PrimitiveLine')).filter(o => SG(o, 'Net')).length;

    const csv = rows.map(r => r.join(',')).join('\r\n');
    let saved = '';
    try { if (eda.sys_FileSystem && eda.sys_FileSystem.saveFile) { await eda.sys_FileSystem.saveFile(new Blob([csv], { type: 'text/csv' }), 'alu_layout.csv'); saved = 'saved as alu_layout.csv (your Downloads folder)'; } } catch (e) { report.saveError = msg(e); }
    if (!saved) try { await navigator.clipboard.writeText(csv); saved = 'copied to the clipboard - paste it to Claude'; } catch (e) {}
    try { console.log('ALU layout CSV\n' + csv); } catch (e) {}
    report.layout = saved || 'only in the browser console (F12) - copy it from there';
    report.outline = r0(ob[0]) + ',' + r0(ob[1]) + ' .. ' + r0(ob[2]) + ',' + r0(ob[3]) + ' mil (' + ((ob[2] - ob[0]) / 1000).toFixed(2) + ' x ' + ((ob[3] - ob[1]) / 1000).toFixed(2) + ' in)';
    report.square4x4 = r0(X0) + ',' + r0(YB) + ' .. ' + r0(X1) + ',' + r0(YT) + ' mil';
    report.items = rows.length - 1; report.tracks = nTrack;
    report.outside4x4 = rows.filter(r => r[11] === 'OUT' && r[0] !== 'pour' && r[1] !== 'outline').map(r => r[0] === 'part' ? r[1] : r[0] + ' ' + r[2] + ',' + r[3]);
    report.next = 'Nothing was changed. Send alu_layout.csv (or paste it) to Claude, with a screenshot of the board.';
    return report;
  }

  // P7 (fitCheck, changes nothing) / P8 (fit): board 5 x 4 -> 4 x 4 in (101.6 mm square), NW corner kept: the east edge moves in 1 in.
  // The move list was made from P6's alu_layout.csv of 2026-12-21: every part must still be where that list says, else refused.
  // P7 checks the new pin positions against every other pin, the holes, the vias and the new board edge.
  if (MODE === 'fitCheck' || MODE === 'fit') {
    const APPLY = MODE === 'fit', P = eda.pcb_PrimitiveComponent, D = eda.pcb_Document, NEW = 4000, CUT = 1000;
    if (!P) { report.problems.push('this is not a PCB - open the PCB editor and run ALU > P7 / P8 there. Nothing was changed.'); return report; }
    delete report.placed; delete report.wires; delete report.flags;
    // designator: [from x, from y, to x, to y, to rotation]
    const MOVES = {
      R9: [3550, -725, 950, 400, 0], R8: [3675, -725, 1475, 400, 0], R7: [3775, -725, 2000, 400, 0],   // resistor group: top, horizontal
      R6: [3875, -725, 950, 250, 0], R5: [3975, -725, 1475, 250, 0], R4: [4075, -725, 2000, 250, 0],
      R3: [4175, -725, 950, 100, 0], R2: [4275, -725, 1475, 100, 0], R1: [4375, -725, 2000, 100, 0],
      P4: [4154, 0, 3350, 0, 180], R51: [4600, -700, 3650, -600, -90],   // P4 right-angle: body runs north to the edge, kept flush
      // top row 200 mil west so P4's pins clear U5; C6 beside the (0,0) hole
      U4: [1000, -200, 800, -200, 0], C5: [1800, -200, 1600, -200, -90], U5: [2600, -200, 2400, -200, 0], C6: [200, -200, 25, -225, -90],
      // '181 row (the logo's row): resistors 600, U8 550, U9 650 mil west; C2 out of the resistors' way, C3 below LED28, C10 above U9
      R66: [1500, -1450, 900, -1450, -90], R67: [1400, -1450, 800, -1450, -90], R68: [1300, -1450, 700, -1450, -90], R69: [1200, -1450, 600, -1450, -90],
      R70: [1100, -1450, 500, -1450, -90], R71: [1000, -1450, 400, -1450, -90], R72: [900, -1450, 300, -1450, -90], R73: [800, -1450, 200, -1450, -90],
      C2: [100, -1500, -75, -1500, -90], C3: [1675, -1200, 1100, -1400, -90], U8: [2400, -1375, 1850, -1375, 0],   // U8 clear of LED28's body
      C11: [3100, -1200, 2500, -1200, -90], U9: [3800, -1375, 3150, -1375, 0], C10: [4525, -1225, 3500, -930, 0],
      // lower MCP23017 row
      U2: [3350, -2125, 3050, -2125, 0], R52: [4150, -2150, 2250, -2150, -90], C1: [4550, -1850, 3550, -1850, -90] };
    const HOLES = [[4630, -10, 3600, -250], [4600, -3300, 3600, -3300]];          // tooling holes (layer 12 fills) outside the square
    const LOGO = { from: [100, -1350], to: [100, 470], w: 504, h: 435 };         // the top-silk image -> NW corner, 72 % size
    const PIN_MIN = 70, EDGE_MIN = 45, VIA_MIN = 50, HOLE_MIN = 110;

    const r0 = v => Math.round(v), idOf = o => SG(o, 'PrimitiveId'), near = (a, b, t) => Math.abs(a - b) <= t;
    const isOutline = L => L === 11 || String(L) === '11' || /OUTLINE/i.test(String(L));
    const getAll = async cls => { const C = eda[cls]; if (!C || !C.getAll) return []; try { return (await C.getAll()) || []; } catch (e) { report.problems.push('could not read ' + cls + ': ' + msg(e)); return []; } };
    const polyOf = o => { for (const k of ['Polygon', 'ComplexPolygon']) { const pg = SG(o, k); if (pg == null) continue;
      let src = pg; try { if (pg.getSource) src = pg.getSource(); } catch (e) {} return { k, src }; } return null; };
    const pairs = src => { if (!Array.isArray(src)) return null; if (src[0] === 'R' || src[0] === 'CIRCLE') return [[1, 2]];
      const out = []; let i = 0; while (i < src.length) { const t = src[i]; if (typeof t === 'string') { i += (t === 'ARC' || t === 'CARC') ? 2 : 1; continue; }
        if (typeof t !== 'number' || typeof src[i + 1] !== 'number') return null; out.push([i, i + 1]); i += 2; } return out.length ? out : null; };
    const mapSrc = (src, f) => { if (Array.isArray(src) && Array.isArray(src[0])) { const s = src.map(q => mapSrc(q, f)); return s.includes(null) ? null : s; }
      const pp = pairs(src); if (!pp) return null; const n = src.slice(); for (const [ix, iy] of pp) { const [x, y] = f(n[ix], n[iy]); n[ix] = x; n[iy] = y; } return n; };
    const ptsOf = src => { const out = []; mapSrc(src, (x, y) => { out.push([x, y]); return [x, y]; }); return out; };
    const ctr = src => { if (Array.isArray(src) && src[0] === 'R') return [+src[1] + +src[3] / 2, +src[2] - Math.abs(+src[4]) / 2];
      const ps = ptsOf(src); if (!ps.length) return null; const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]);
      return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
    const mkPoly = (k, src) => { const M = eda.pcb_MathPolygon; try { if (M) { const f = k === 'ComplexPolygon' ? M.createComplexPolygon : M.createPolygon; if (f) { const r = f.call(M, src); if (r) return r; } } } catch (e) {} return src; };
    const mod = async (cls, o, props) => { const C = eda[cls];
      try { if (await C.modify(idOf(o), props)) return true; } catch (e) {}
      try { const a = o.toAsync(); for (const [k, v] of Object.entries(props)) a['setState_' + k[0].toUpperCase() + k.slice(1)](v); await a.done(); return true; } catch (e) { return false; } };

    // --- outline: must be the 5 x 4 in board
    const polylines = await getAll('pcb_PrimitivePolyline');
    let ol = null;
    for (const o of polylines) { if (!isOutline(SG(o, 'Layer'))) continue; const pg = polyOf(o); if (!pg) continue; const ps = ptsOf(pg.src); if (!ps.length) continue;
      let x0, x1, yB, yT;
      if (pg.src[0] === 'R') { x0 = +pg.src[1]; x1 = x0 + +pg.src[3]; yT = +pg.src[2]; yB = yT - Math.abs(+pg.src[4]); }
      else { const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]); x0 = Math.min(...xs); x1 = Math.max(...xs); yB = Math.min(...ys); yT = Math.max(...ys); }
      if (near(x1 - x0, 5000, 25) && near(yT - yB, 4000, 25)) ol = { o, pg, x0, x1, yB, yT };
      else if (near(x1 - x0, 4000, 25) && near(yT - yB, 4000, 25)) { report.problems.push('the board is already 4 x 4 in - nothing to do. Nothing was changed.'); return report; } }
    if (!ol) { report.problems.push('no 5 x 4 in outline polyline found on the outline layer. Nothing was changed.'); return report; }
    if (!near(ol.x0, -200, 5) || !near(ol.yT, 500, 5)) { report.problems.push('the outline is not where alu_layout.csv had it (NW corner ' + r0(ol.x0) + ', ' + r0(ol.yT) + ', expected -200, 500). Nothing was changed - run P6 again and send it to Claude.'); return report; }
    const X0 = ol.x0, X1 = ol.x0 + NEW, YB = ol.yB, YT = ol.yT;
    report.outlineNow = '5.00 x 4.00 in'; report.outlineNew = '4.00 x 4.00 in (101.6 mm square), west, north and south edges unchanged';

    // --- parts: find, check they are where the list says, collect pins
    const comps = await getAll('pcb_PrimitiveComponent'), byRef = {};
    for (const c of comps) byRef[String(SG(c, 'Designator') || '')] = c;
    const stale = [], pins = [];   // pins: { ref, x, y } at their NEW positions
    const plan = [];
    for (const c of comps) { const ref = String(SG(c, 'Designator') || ''), x = SG(c, 'X'), y = SG(c, 'Y'), rot = SG(c, 'Rotation') || 0;
      let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(idOf(c))) || []; } catch (e) {}
      const m = MOVES[ref];
      if (m && !(near(x, m[0], 5) && near(y, m[1], 5))) { stale.push(ref + ' is at ' + r0(x) + ', ' + r0(y) + ' (list: ' + m[0] + ', ' + m[1] + ')'); continue; }
      const a = m ? (m[4] - rot) * Math.PI / 180 : 0, cs = Math.cos(a), sn = Math.sin(a), tx = m ? m[2] : x, ty = m ? m[3] : y;
      for (const p of ps) { const dx = SG(p, 'X') - x, dy = SG(p, 'Y') - y; pins.push({ ref, x: tx + dx * cs - dy * sn, y: ty + dx * sn + dy * cs, moved: !!m }); }
      if (m) plan.push({ ref, c, to: { x: m[2], y: m[3], rotation: m[4] } }); }
    const missing = Object.keys(MOVES).filter(r => !byRef[r]);
    if (missing.length) stale.push('not on the board: ' + missing.join(', '));
    if (stale.length) { report.problems.push('the board changed since alu_layout.csv - ' + stale.join('; ') + '. Nothing was changed. Run P6 again and send the new CSV to Claude.'); return report; }

    // --- holes, logo, vias
    const fills = (await getAll('pcb_PrimitiveFill')).filter(o => String(SG(o, 'Layer')) === '12' || /MULTI/i.test(String(SG(o, 'Layer'))));
    const holes = [];   // { x, y, o, pg, to }
    for (const o of fills) { const pg = polyOf(o); const c = pg && ctr(pg.src); if (!c) continue;
      const h = HOLES.find(q => near(c[0], q[0], 10) && near(c[1], q[1], 10));
      holes.push({ x: h ? h[2] : c[0], y: h ? h[3] : c[1], o, pg, d: h ? [h[2] - c[0], h[3] - c[1]] : null }); }
    const holeMiss = HOLES.filter(q => !holes.some(h => h.d && near(h.x, q[2], 1) && near(h.y, q[3], 1)));
    if (holeMiss.length) { report.problems.push('tooling hole(s) not found at ' + holeMiss.map(q => q[0] + ', ' + q[1]).join(' and ') + '. Nothing was changed - run P6 again.'); return report; }
    const imgs = []; for (const cls of ['pcb_PrimitiveImage', 'pcb_PrimitiveObject']) for (const o of await getAll(cls)) imgs.push({ cls, o });
    const logo = imgs.find(q => near(SG(q.o, 'X'), LOGO.from[0], 5) && near(SG(q.o, 'Y'), LOGO.from[1], 5));
    if (!logo) { report.problems.push('the logo image is not at ' + LOGO.from.join(', ') + '. Nothing was changed - run P6 again.'); return report; }
    const lw = SG(logo.o, 'Width'), lh = SG(logo.o, 'Height');
    const vias = (await getAll('pcb_PrimitiveVia')).map(o => ({ x: SG(o, 'X'), y: SG(o, 'Y'), net: String(SG(o, 'Net') || '') }));

    // --- checks at the new positions
    const clash = [], viaHits = [], edge = [], d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (let i = 0; i < pins.length; i++) { const p = pins[i]; if (!p.moved) continue;
      for (let j = 0; j < pins.length; j++) { const q = pins[j]; if (q.ref === p.ref || (q.moved && j < i)) continue;
        if (d2(p, q) < PIN_MIN) clash.push(p.ref + ' / ' + q.ref + ' ' + r0(d2(p, q)) + ' mil at ' + r0(p.x) + ', ' + r0(p.y)); }
      for (const h of holes) if (d2(p, h) < HOLE_MIN) clash.push(p.ref + ' / hole at ' + r0(h.x) + ', ' + r0(h.y) + ' ' + r0(d2(p, h)) + ' mil');
      for (const v of vias) if (d2(p, v) < VIA_MIN) viaHits.push(p.ref + ' pin at ' + r0(p.x) + ', ' + r0(p.y) + ' on via ' + v.net); }
    for (const p of pins) if (p.x < X0 + EDGE_MIN || p.x > X1 - EDGE_MIN || p.y < YB + EDGE_MIN || p.y > YT - EDGE_MIN) edge.push(p.ref + ' pin at ' + r0(p.x) + ', ' + r0(p.y));
    for (const h of holes) if (h.x > X1 - 60) edge.push('hole at ' + r0(h.x) + ', ' + r0(h.y));
    // P4's body (right-angle, from the screenshot): 390 mil west / 436 mil east of its centre, from 125 mil north of it to the edge
    if (MOVES.P4 && (MOVES.P4[2] - 390 < X0 + 10 || MOVES.P4[2] + 436 > X1)) edge.push('P4 body ' + (MOVES.P4[2] - 390) + '..' + (MOVES.P4[2] + 436));
    report.p4Body = (MOVES.P4[2] - 390) + '..' + (MOVES.P4[2] + 436) + ' mil (edge ' + r0(X1) + '), flush with the north edge as before';
    const offVias = vias.filter(v => v.x > X1).map(v => v.net + ' at ' + r0(v.x) + ', ' + r0(v.y));
    report[APPLY ? 'moving' : 'wouldMove'] = plan.map(p => p.ref + ' > ' + p.to.x + ',' + p.to.y + (p.to.rotation !== (SG(p.c, 'Rotation') || 0) ? ' rot ' + p.to.rotation : '')).join('; ');
    report.holes = HOLES.map(q => q[0] + ',' + q[1] + ' > ' + q[2] + ',' + q[3]).join('; ') + ' (0,0  0,-3300  3540,-2780 stay)';
    report.logo = 'image ' + r0(lw) + ' x ' + r0(lh) + ' at ' + LOGO.from.join(',') + ' > NW corner ' + LOGO.to.join(',') + ', ' + LOGO.w + ' x ' + LOGO.h + ' (72 %)';
    if (clash.length) report.clashes = clash;
    if (edge.length) report.tooNearEdge = edge;
    if (viaHits.length) report.viasOnNewPins = viaHits.length + ': ' + viaHits.slice(0, 12).join('; ') + (viaHits.length > 12 ? ' ...' : '');
    if (offVias.length) report.viasOffBoard = offVias;
    if (clash.length || edge.length) { report.problems.push('the move list has clashes (above). Nothing was changed - send this report to Claude.'); return report; }
    if (!APPLY) { report.next = 'Nothing was changed. Tracks do not follow the parts: the moved parts must be rerouted, and vias on new pins / off the board deleted. If this looks right, run P8.'; return report; }

    // --- apply (one undo step)
    let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('ALU P8 board 4 x 4 in'); } catch (e) {}
    const failed = []; let moved = 0;
    const s = ol.pg.src, ns = s[0] === 'R' ? (() => { const n = s.slice(); n[3] = Math.sign(+s[3] || 1) * NEW; return n; })() : mapSrc(s, (x, y) => [x > X1 + 1 ? x - CUT : x, y]);
    if (!(ns && await mod('pcb_PrimitivePolyline', ol.o, { [ol.pg.k === 'ComplexPolygon' ? 'complexPolygon' : 'polygon']: mkPoly(ol.pg.k, ns) }))) failed.push('board outline');
    for (const p of plan) { if (await mod('pcb_PrimitiveComponent', p.c, p.to)) moved++; else failed.push(p.ref); }
    for (const h of holes) { if (!h.d) continue; const src = mapSrc(h.pg.src, (x, y) => [x + h.d[0], y + h.d[1]]);
      if (src && await mod('pcb_PrimitiveFill', h.o, { [h.pg.k === 'ComplexPolygon' ? 'complexPolygon' : 'polygon']: mkPoly(h.pg.k, src) })) moved++; else failed.push('hole at ' + r0(h.x) + ', ' + r0(h.y)); }
    if (await mod(logo.cls, logo.o, { x: LOGO.to[0], y: LOGO.to[1], width: LOGO.w, height: LOGO.h })) moved++; else failed.push('logo');
    try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z' : 'Ctrl+Z, step by step'; } catch (e) {}
    report.moved = moved;
    // read back
    const after = {}; for (const c of await getAll('pcb_PrimitiveComponent')) after[String(SG(c, 'Designator') || '')] = c;
    const off = plan.filter(p => { const c = after[p.ref]; return !c || !near(SG(c, 'X'), p.to.x, 2) || !near(SG(c, 'Y'), p.to.y, 2); }).map(p => p.ref);
    if (off.length) failed.push('not at the new place after the move: ' + off.join(', '));
    const lg = (await getAll(logo.cls)).find(o => idOf(o) === idOf(logo.o));
    if (lg) { report.logoNow = r0(SG(lg, 'X')) + ',' + r0(SG(lg, 'Y')) + ' size ' + r0(SG(lg, 'Width')) + ' x ' + r0(SG(lg, 'Height'));
      if (!near(SG(lg, 'Width'), LOGO.w, 5)) report.logoNote = 'the size did not change - set it by hand (Properties: width ' + LOGO.w + ', height ' + LOGO.h + ' mil), else it overlaps the hole at 0,0 and C6'; }
    const o2 = (await getAll('pcb_PrimitivePolyline')).find(o => idOf(o) === idOf(ol.o)), pg2 = o2 && polyOf(o2);
    if (pg2) { const ps = ptsOf(pg2.src), w = pg2.src[0] === 'R' ? Math.abs(+pg2.src[3]) : Math.max(...ps.map(p => p[0])) - Math.min(...ps.map(p => p[0]));
      report.outlineNow = (w / 1000).toFixed(2) + ' x 4.00 in'; if (!near(w, NEW, 5)) failed.push('outline is ' + (w / 1000).toFixed(2) + ' in wide - resize by hand'); }
    if (failed.length) report.problems.push('not changed (locked or grouped? right-click > Unlock / Ungroup, Ctrl+Z, run P8 again): ' + failed.join(', '));
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' :
      'Done. Delete the vias listed, reroute the moved parts, delete the 4 net-less Inner2 pours, run P4 / P5 to rebuild the Inner1 pours, redo the dimensions, then DRC. Undo: Ctrl+Z.';
    return report;
  }

  // P4 (poursCheck, changes nothing) / P5 (pours): Inner1 (layer 15) = signal layer with two pours, +5V and VDD, split so that the
  // +5V and VDD pins fall in their own pour. The split is one straight cut, or a rectangle in one board corner (the other net gets the
  // L-shaped rest), whichever leaves the fewest pins on the wrong side, then the widest clearance. Pours already on Inner1 are replaced.
  // Inner2 (layer 16) = GND plane: only reported on.
  if (MODE === 'poursCheck' || MODE === 'pours') {
    const APPLY = MODE === 'pours', L1 = 15, L2 = 16, NA = '+5V', NB = 'VDD', EDGE = 20, GAP = 30;
    const P = eda.pcb_PrimitiveComponent, D = eda.pcb_Document, PP = eda.pcb_PrimitivePour;
    if (!P) { report.problems.push('this is not a PCB - open the PCB editor and run ALU > P4 / P5 there. Nothing was changed.'); return report; }
    delete report.placed; delete report.wires; delete report.flags;
    const r1 = v => Math.round(v * 10) / 10, idOf = o => SG(o, 'PrimitiveId'), inch = v => (v / 1000).toFixed(2);
    const isL = (L, n) => L === n || String(L) === String(n);
    const getAll = async cls => { const C = eda[cls]; if (!C || !C.getAll) return []; try { return (await C.getAll()) || []; } catch (e) { report.problems.push('could not read ' + cls + ': ' + msg(e)); return []; } };
    const srcOf = o => { for (const k of ['Polygon', 'ComplexPolygon']) { const pg = SG(o, k); if (pg == null) continue; try { return pg.getSource ? pg.getSource() : pg; } catch (e) { return pg; } } return null; };

    // --- board outline (layer 11): bounding box + corner radius
    let bx0, bx1, by0, by1, rad = 0;
    for (const o of await getAll('pcb_PrimitivePolyline')) { const L = SG(o, 'Layer'); if (!(isL(L, 11) || /OUTLINE/i.test(String(L)))) continue;
      const s = srcOf(o); if (!Array.isArray(s)) continue;
      if (s[0] === 'R') { const x = +s[1], y = +s[2], w = +s[3], h = Math.abs(+s[4]);   // top-left corner, height downwards (as P3 found)
        bx0 = Math.min(x, x + w); bx1 = Math.max(x, x + w); by1 = y; by0 = y - h; rad = Math.abs(+s[6] || 0); }
      else { const xs = [], ys = []; for (let i = 0; i < s.length;) { if (typeof s[i] === 'string') { i += (s[i] === 'ARC' || s[i] === 'CARC') ? 2 : 1; continue; }
          xs.push(+s[i]); ys.push(+s[i + 1]); i += 2; }
        if (!xs.length) continue; bx0 = Math.min(...xs); bx1 = Math.max(...xs); by0 = Math.min(...ys); by1 = Math.max(...ys);
        rad = 120; }                                                   // unknown corners: assume rounded, chamfer 120 mil
      break; }
    if (bx0 == null) { report.problems.push('no board outline found. Nothing was changed.'); return report; }
    report.board = inch(bx1 - bx0) + ' x ' + inch(by1 - by0) + ' in';
    const X0 = bx0 + EDGE, X1 = bx1 - EDGE, Y0 = by0 + EDGE, Y1 = by1 - EDGE;

    // --- every +5V / VDD pad (footprint pins + free pads)
    const pads = [], seen = new Set(), K = (x, y) => Math.round(x) + ',' + Math.round(y);
    const conn = {}; for (const c of DATA.conn) conn[c.ref + '-' + c.pin] = c.net;
    for (const c of await getAll('pcb_PrimitiveComponent')) { const d = String(SG(c, 'Designator') || '');
      let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(idOf(c))) || []; } catch (e) {}
      for (const p of ps) { const x = SG(p, 'X'), y = SG(p, 'Y'), n = String(SG(p, 'PadNumber') ?? SG(p, 'PinNumber') ?? '');
        const net = String(SG(p, 'Net') || conn[d + '-' + n] || ''); seen.add(K(x, y));
        if (net === NA || net === NB) pads.push({ x, y, net, name: (d || '?') + '-' + n, layer: SG(p, 'Layer') }); } }
    for (const p of await getAll('pcb_PrimitivePad')) { const x = SG(p, 'X'), y = SG(p, 'Y'), net = String(SG(p, 'Net') || '');
      if (!seen.has(K(x, y)) && (net === NA || net === NB)) pads.push({ x, y, net, name: 'free pad at ' + r1(x) + ', ' + r1(y), layer: SG(p, 'Layer') }); }
    const nA = pads.filter(p => p.net === NA).length, nB = pads.length - nA;
    report.pins = { [NA]: nA, [NB]: nB };
    if (!nA || !nB) { report.problems.push('need both ' + NA + ' and ' + NB + ' pins on the board (found ' + nA + ' / ' + nB + '). Nothing was changed.'); return report; }
    const smd = pads.filter(p => p.layer != null && !isL(p.layer, 12) && !/MULTI/i.test(String(p.layer)));
    if (smd.length) report.smdPins = smd.map(p => p.name + ' (' + p.net + ', one-sided pad: needs a via to reach Inner1)');

    // --- choose the split
    const cuts = vals => { const u = [...new Set(vals.map(Math.round))].sort((a, b) => a - b), out = [];
      for (let i = 1; i < u.length; i++) if (u[i] - u[i - 1] > GAP) out.push((u[i] + u[i - 1]) / 2); return out; };
    const cxs = cuts(pads.map(p => p.x)), cys = cuts(pads.map(p => p.y));
    const segD = (p, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / ((dx * dx + dy * dy) || 1)));
      return Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy); };
    let best = null;
    const consider = (s) => { // s: { inside(p) -> bool, segs: [[ax,ay,bx,by]], netIn, nCuts, ... }
      const wrong = pads.filter(p => (s.inside(p) ? s.netIn : s.netOut) !== p.net);
      const margin = Math.min(...pads.map(p => Math.min(...s.segs.map(g => segD(p, ...g)))));
      const score = [wrong.length, s.nCuts, -margin];
      if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && (score[1] < best.score[1] || (score[1] === best.score[1] && score[2] < best.score[2]))))
        best = Object.assign(s, { wrong, margin, score }); };
    for (const [netIn, netOut] of [[NA, NB], [NB, NA]]) {
      for (const c of cxs) consider({ kind: 'vertical cut', c, netIn, netOut, nCuts: 1, inside: p => p.x < c, segs: [[c, Y0, c, Y1]] });
      for (const c of cys) consider({ kind: 'horizontal cut', c, netIn, netOut, nCuts: 1, inside: p => p.y > c, segs: [[X0, c, X1, c]] });
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const cx of cxs) for (const cy of cys) {   // corner: sx -1 = left, sy 1 = top
        const ex = sx < 0 ? X0 : X1, ey = sy > 0 ? Y1 : Y0;
        consider({ kind: 'corner ' + (sy > 0 ? 'top' : 'bottom') + '-' + (sx < 0 ? 'left' : 'right'), cx, cy, sx, sy, netIn, netOut, nCuts: 2,
          inside: p => (sx < 0 ? p.x < cx : p.x > cx) && (sy > 0 ? p.y > cy : p.y < cy), segs: [[cx, cy, cx, ey], [cx, cy, ex, cy]] }); } }
    if (!best) { report.problems.push('could not find a split. Nothing was changed.'); return report; }

    // --- polygons (points, then the board corners chamfered so the copper stays inside a rounded outline)
    const h = GAP / 2, rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];   // x a..c, y b..d
    let polyIn, polyOut;
    if (best.kind === 'vertical cut') { polyIn = rect(X0, Y0, best.c - h, Y1); polyOut = rect(best.c + h, Y0, X1, Y1); }
    else if (best.kind === 'horizontal cut') { polyIn = rect(X0, best.c + h, X1, Y1); polyOut = rect(X0, Y0, X1, best.c - h); }
    else { // build for the top-left corner, then mirror
      const mx = x => best.sx < 0 ? x : X0 + X1 - x, my = y => best.sy > 0 ? y : Y0 + Y1 - y;
      const cx = mx(best.cx), cy = my(best.cy);
      const inTL = rect(X0, cy + h, cx - h, Y1);
      const outTL = [[X0, Y0], [X1, Y0], [X1, Y1], [cx + h, Y1], [cx + h, cy - h], [X0, cy - h]];
      const back = pts => { const m = pts.map(([x, y]) => [mx(x), my(y)]); return (best.sx < 0) === (best.sy > 0) ? m : m.reverse(); };
      polyIn = back(inTL); polyOut = back(outTL); }
    const cham = Math.max(0, rad - EDGE * 0.4);
    const chamfer = pts => { if (cham < 1) return pts; const out = [];
      const near = (a, b) => Math.abs(a - b) < 0.01;
      pts.forEach((v, i) => { const corner = (near(v[0], X0) || near(v[0], X1)) && (near(v[1], Y0) || near(v[1], Y1));
        if (!corner) { out.push(v); return; }
        for (const q of [pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length]]) {
          const dx = q[0] - v[0], dy = q[1] - v[1], l = Math.hypot(dx, dy) || 1, k = Math.min(cham, l / 2) / l; out.push([v[0] + dx * k, v[1] + dy * k]); } });
      return out; };
    const src = pts => { const p = chamfer(pts).map(([x, y]) => [r1(x), r1(y)]); const s = [p[0][0], p[0][1], 'L']; for (const q of p.slice(1)) s.push(q[0], q[1]); return s; };
    const sIn = src(polyIn), sOut = src(polyOut);
    const simple = { how: best.kind + (best.c != null ? ' at ' + (best.kind[0] === 'v' ? 'x ' : 'y ') + r1(best.c) : ' at x ' + r1(best.cx) + ', y ' + r1(best.cy)) +
      ': ' + best.netIn + ' ' + (best.kind[0] === 'v' ? 'left' : best.kind[0] === 'h' ? 'top' : 'in the corner') + ', ' + best.netOut + ' the rest',
      traces: best.wrong.length, wrong: best.wrong, pours: [[best.netIn, sIn], [best.netOut, sOut]] };

    // nearest-pin split on a 25 mil grid (see planRegions), used when it needs fewer extra traces than the straight / corner split
    const net = k => k === 1 ? NA : NB;
    let grid = null;
    try { grid = planRegions(pads.map(p => ({ x: p.x, y: p.y, k: p.net === NA ? 1 : 2 })),
      { X0, X1, Y0, Y1, bx0, bx1, by0, by1, rad, edge: EDGE }, { G: 25, GAPC: 2, KR: 60, CORR: 2, prefer: 1 }); } catch (e) { report.gridError = msg(e); }
    // +5V is the supply (P4 in, ESP32 module and '181s out): keep it in one pour first, then fewest extra traces
    const simple5Whole = !simple.wrong.some(p => p.net === NA);
    const useGrid = grid && !grid.problems.length && (grid.split < (simple5Whole ? 0 : 1) || (grid.split === (simple5Whole ? 0 : 1) && grid.traces < simple.traces));
    const desc = g => g.traces + ' extra trace(s), ' + g.pieces.filter(p => p.k === 1).length + ' ' + NA + ' + ' + g.pieces.filter(p => p.k === 2).length + ' ' + NB +
      ' pour(s), ' + g.vertices + ' corners, ' + (g.corr * 2 + 1) * 25 + ' mil joining strips' + (g.problems.length ? ' (' + g.problems.join('; ') + ')' : '');
    report.options = { 'straight / corner split': simple.traces + ' extra trace(s)' + (simple5Whole ? '' : ', ' + NA + ' split'),
      ['nearest-pin, ' + NA + ' kept whole']: grid ? (grid.split ? 'not possible - ' : '') + desc(grid) : 'failed',
      'nearest-pin, fewest traces': grid && grid.fewest ? desc(grid.fewest) : 'failed' };
    report.chosen = useGrid ? 'nearest-pin, ' + NA + (grid.split ? ' split (could not keep it whole)' : ' kept whole') : 'straight / corner split';
    let plan;
    if (useGrid) {
      const src2 = pts => { const p = pts.map(([x, y]) => [r1(x), r1(y)]), s = [p[0][0], p[0][1], 'L']; for (const q of p.slice(1)) s.push(q[0], q[1]); return s; };
      const count = {}; plan = grid.pieces.map(pc => { const n = net(pc.k); count[n] = (count[n] || 0) + 1; return [n, src2(pc.pts), n + ' Inner1 ' + count[n]]; });
      report.split = 'nearest-pin split (each spot goes to the nearest power pin), ' + (2 * 25) + ' mil gap between the nets';
      const pinName = i => pads[i].name + ' (' + pads[i].net + ')';
      if (grid.uncovered.length) report.wrongSide = grid.uncovered.map(i => pinName(i) + ' - no ' + pads[i].net + ' copper reached it: route it on Top / Bottom');
      const islands = grid.pieces.filter((pc, i, all) => all.filter(q => q.k === pc.k).length > 1);
      if (islands.length) report.islands = islands.map(pc => net(pc.k) + ' pour with ' + pc.pins.map(i => pads[i].name).join(', ') + ' - join the ' + net(pc.k) + ' pours with one trace');
    } else {
      plan = simple.pours.map(([n, s]) => [n, s, n + ' Inner1']);
      report.split = simple.how;
      report.clearance = r1(best.margin) + ' mil from the split line to the nearest power pin' + (best.margin < 60 ? ' - TIGHT, check it' : '');
      if (best.wrong.length) report.wrongSide = best.wrong.map(p => p.name + ' (' + p.net + ') - route it on Top / Bottom');
    }
    report.pours = plan.map(([n, s, name]) => name + ': ' + s.filter(v => typeof v === 'number').length / 2 + ' corners');

    const pours = await getAll('pcb_PrimitivePour');
    const on1 = pours.filter(o => isL(SG(o, 'Layer'), L1)), on2 = pours.filter(o => isL(SG(o, 'Layer'), L2));
    if (on1.length) report[APPLY ? 'replacing' : 'wouldReplace'] = on1.map(o => 'Inner1 pour, net ' + (SG(o, 'Net') || '(none)'));
    const gndOK = on2.some(o => SG(o, 'Net') === 'GND');
    report.inner2 = on2.length ? on2.map(o => 'pour, net ' + (SG(o, 'Net') || '(none)')).join('; ') + (gndOK ? ' - GND present, kept' : ' - no GND pour: P5 adds one')
      : 'no pour on Inner2: P5 ' + (APPLY ? 'adds' : 'would add') + ' a full-board GND pour';
    if (!gndOK) plan.push(['GND', src(rect(X0, Y0, X1, Y1)), 'GND Inner2', L2]);
    if (!APPLY) { report.next = 'Nothing was changed. If the split looks right, run P5.'; return report; }
    if (!PP || !PP.create || !eda.pcb_MathPolygon) { report.problems.push('this EasyEDA has no pour API (pcb_PrimitivePour.create). Nothing was changed.'); return report; }

    // --- apply (one undo step). Every pour is CREATED (createPolygon of a closed ring works; open rings throw "reading 'primitiveId'"),
    // checked by reading the layer back; other forms tried in turn. Old Inner1 pours are deleted only after all new Inner1 pours exist.
    let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('ALU P5 Inner1 / Inner2 pours'); } catch (e) {}
    const finish = async () => { try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z' : 'Ctrl+Z, step by step'; } catch (e) {} };
    const M = eda.pcb_MathPolygon, tried = [];
    const closed = r => { const n = r.slice(); if (n[n.length - 2] !== r[0] || n[n.length - 1] !== r[1]) n.push(r[0], r[1]); return n; };
    const forms = r => [   // [label, () => polygon object]
      ['polygon, closed ring', () => M.createPolygon(closed(r))],
      ['complex [closed ring]', () => M.createComplexPolygon && M.createComplexPolygon([closed(r)])],
      ['polygon', () => M.createPolygon(r)],
      ['complex [ring]', () => M.createComplexPolygon && M.createComplexPolygon([r])]];
    const onLayer = async L => (await getAll('pcb_PrimitivePour')).filter(o => isL(SG(o, 'Layer'), L));
    const oldIds = new Set(on1.map(idOf)), made = [];
    let inner1OK = true;
    for (const [net, r, name, layer = L1] of plan) {
      let done = false;
      for (const [fl, mk] of forms(r)) { let pg = null; try { pg = mk(); } catch (e) {} if (!pg) continue;
        for (const [cl, call] of [['full', () => PP.create(net, layer, pg, 'solid', false, name, 1, 10, false)], ['short', () => PP.create(net, layer, pg)]]) {
          const before = (await onLayer(layer)).filter(o => SG(o, 'Net') === net && !oldIds.has(idOf(o))).length;
          try { await call(); } catch (e) { tried.push(name + ' ' + cl + ' ' + fl + ': ' + msg(e)); }
          if ((await onLayer(layer)).filter(o => SG(o, 'Net') === net && !oldIds.has(idOf(o))).length > before) { done = true; made.push(name + (fl === 'polygon, closed ring' && cl === 'full' ? '' : ' (' + cl + ', ' + fl + ')')); break; } }
        if (done) break; }
      if (!done) { report.problems.push(name + ': could not be made - see "tried"'); if (layer === L1) inner1OK = false; } }
    if (on1.length) {
      if (inner1OK) { try { await PP.delete(on1.map(idOf)); } catch (e) {}
        if ((await onLayer(L1)).some(o => oldIds.has(idOf(o)))) report.problems.push('old Inner1 pour(s) still there: select and delete them by hand'); else report.oldDeleted = on1.length; }
      else report.problems.push('old Inner1 pour(s) kept, because a new Inner1 pour failed'); }
    report.nowOnInner1 = (await onLayer(L1)).map(o => String(SG(o, 'Net') || '(no net)'));
    report.nowOnInner2 = (await onLayer(L2)).map(o => String(SG(o, 'Net') || '(no net)'));
    await finish();
    if (tried.length) report.tried = tried.slice(0, 12);
    report.made = made;
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. Rebuild all copper pours, then DRC. Undo: Ctrl+Z.';
    return report;
  }

  report.problems.push('unknown mode ' + MODE);
  return report;
}

/*
 * planRegions: split a board layer between two power nets (codes 1 and 2) on a G-mil grid.
 * pads: [{x, y, k}] with k = 1 or 2.  B: {X0, X1, Y0, Y1 (copper area), bx0, bx1, by0, by1 (board), rad (outline corner), edge}.
 * Start: every cell takes the net of its nearest pin. Then cut-off pieces of a net are joined to its biggest piece by a corridor
 * (CORR cells either side, kept clear of the other net's pins), in both net orders; the order with the fewest extra traces wins.
 * Cleanup: a gap of GAPC cells between the nets (the cell farther from its own pins gives way), no diagonal pinches, holes opened
 * with a 1-cell slit, pinless pieces dropped. Each piece is traced into one rectilinear polygon (no holes, no self-contact).
 * Returns {pieces: [{k, pts: [[x, y]...], pins: [pad indexes]}], uncovered: [pad indexes], traces, problems}.
 */
function planRegions(pads, B, O) {
  const G = O.G || 25, GAPC = O.GAPC || 2, KR = O.KR || 60, PREFER = O.prefer || 0;   // prefer: net code to keep in one piece first
  let CORR = O.CORR || 2, prot = null;   // prot: corridor cells - in the cleanup the other net gives way to them
  const nx = Math.max(1, Math.floor((B.X1 - B.X0) / G)), ny = Math.max(1, Math.floor((B.Y1 - B.Y0) / G)), N = nx * ny;
  const cxOf = i => B.X0 + (i + 0.5) * G, cyOf = j => B.Y0 + (j + 0.5) * G;
  const blocked = new Uint8Array(N);
  if (B.rad > B.edge + G) {
    const cs = [[B.bx0 + B.rad, B.by0 + B.rad, -1, -1], [B.bx1 - B.rad, B.by0 + B.rad, 1, -1], [B.bx0 + B.rad, B.by1 - B.rad, -1, 1], [B.bx1 - B.rad, B.by1 - B.rad, 1, 1]];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = cxOf(i), y = cyOf(j);
      for (const [ax, ay, sx, sy] of cs) if ((x - ax) * sx > 0 && (y - ay) * sy > 0 && Math.hypot(x - ax, y - ay) > B.rad - B.edge - G * 0.75) blocked[j * nx + i] = 1; } }
  const clampI = v => Math.max(0, Math.min(nx - 1, v)), clampJ = v => Math.max(0, Math.min(ny - 1, v));
  const pinCell = pads.map(p => clampJ(Math.floor((p.y - B.Y0) / G)) * nx + clampI(Math.floor((p.x - B.X0) / G)));
  const dist = [null, new Float64Array(N).fill(1e9), new Float64Array(N).fill(1e9)];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i, x = cxOf(i), y = cyOf(j);
    for (const p of pads) { const d = Math.hypot(p.x - x, p.y - y); if (d < dist[p.k][c]) dist[p.k][c] = d; } }
  const N4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const nb = (c, d) => { const i = c % nx + N4[d][0], j = (c / nx | 0) + N4[d][1]; return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i; };
  const forbid = k => { const o = 3 - k, f = new Uint8Array(N), lim = KR + GAPC * G + G; for (let c = 0; c < N; c++) f[c] = blocked[c] || dist[o][c] < lim ? 1 : 0; return f; };
  const F = [null, forbid(1), forbid(2)];

  const pieces = (lab, k) => { const id = new Int32Array(N).fill(-1), out = [];
    for (let s = 0; s < N; s++) { if (lab[s] !== k || id[s] >= 0) continue;
      const cells = [s]; id[s] = out.length;
      for (let q = 0; q < cells.length; q++) for (let d = 0; d < 4; d++) { const n = nb(cells[q], d); if (n >= 0 && lab[n] === k && id[n] < 0) { id[n] = out.length; cells.push(n); } }
      out.push({ cells, pins: [] }); }
    pads.forEach((p, i) => { if (p.k === k && id[pinCell[i]] >= 0) out[id[pinCell[i]]].pins.push(i); });
    return { id, list: out }; };

  // shortest corridor (Dijkstra, turn penalty) from piece `src` to piece `dst` through cells allowed for net k
  const corridor = (lab, k, srcCells, dstId, id) => {
    const S = N * 4, best = new Float64Array(S).fill(Infinity), prev = new Int32Array(S).fill(-1), heap = [];
    const push = (c, s) => { heap.push([c, s]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    for (const c of srcCells) for (let d = 0; d < 4; d++) { best[c * 4 + d] = 0; push(0, c * 4 + d); }
    while (heap.length) { const [cost, s] = pop(); if (cost > best[s]) continue; const c = s >> 2, d0 = s & 3;
      if (id[c] === dstId) { const path = []; for (let t = s; t >= 0; t = prev[t]) path.push(t >> 2); return path; }
      for (let d = 0; d < 4; d++) { const n = nb(c, d); if (n < 0 || F[k][n]) continue;
        const nc = cost + (lab[n] === k ? 0.2 : 1) + (d === d0 ? 0 : 3), t = n * 4 + d;
        if (nc < best[t]) { best[t] = nc; prev[t] = s; push(nc, t); } } }
    return null; };
  const connect = (lab, k) => { const gaveUp = new Set();
    for (let guard = 0; guard < 40; guard++) {
      const P = pieces(lab, k), withPins = P.list.map((p, i) => [p, i]).filter(([p]) => p.pins.length);
      if (withPins.length <= 1) return;
      withPins.sort((a, b) => b[0].pins.length - a[0].pins.length || b[0].cells.length - a[0].cells.length);
      const main = withPins[0][1], todo = withPins.slice(1).find(([p]) => !gaveUp.has(p.pins[0]));
      if (!todo) return;
      const path = corridor(lab, k, todo[0].cells, main, P.id);
      if (!path) { gaveUp.add(todo[0].pins[0]); continue; }
      for (const c of path) { const ci = c % nx, cj = c / nx | 0;
        for (let dj = -CORR; dj <= CORR; dj++) for (let di = -CORR; di <= CORR; di++) { const i = ci + di, j = cj + dj;
          if (i >= 0 && j >= 0 && i < nx && j < ny && !F[k][j * nx + i]) { lab[j * nx + i] = k; prot[j * nx + i] = 1; } } } } };

  const own = (lab, c) => lab[c] ? dist[lab[c]][c] : 1e9;
  const cleanup = lab => {
    for (let round = 0; round < 12; round++) {
      let changed = false;
      // gap between the nets: of two cells of different nets within GAPC, the one farther from its own pins gives way
      const kill = [];
      for (let c = 0; c < N; c++) { if (!lab[c]) continue; const ci = c % nx, cj = c / nx | 0, dc = own(lab, c);
        outer: for (let dj = -GAPC; dj <= GAPC; dj++) for (let di = -GAPC; di <= GAPC; di++) { const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const n = j * nx + i;
          if (!lab[n] || lab[n] === lab[c]) continue;
          const yield_ = prot[c] !== prot[n] ? prot[n] > prot[c] : (dc > own(lab, n) || (dc === own(lab, n) && lab[c] === 1));
          if (yield_) { kill.push(c); break outer; } } }
      for (const c of kill) { lab[c] = 0; changed = true; }
      // diagonal pinches
      for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
        const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
        for (const [p, q, r, s] of [[a, d, b, c], [b, c, a, d]]) if (lab[p] && lab[p] === lab[q] && lab[r] !== lab[p] && lab[s] !== lab[p]) {
          const v = prot[p] !== prot[q] ? (prot[p] ? q : p) : own(lab, p) >= own(lab, q) ? p : q; lab[v] = 0; changed = true; } }
      // holes: fill the empty ones, slit the rest
      for (const k of [1, 2]) { const P = pieces(lab, k);
        for (let pi = 0; pi < P.list.length; pi++) {
          const inP = c => P.id[c] === pi, seen = new Uint8Array(N), q = [];
          for (let i = 0; i < nx; i++) for (const j of [0, ny - 1]) { const c = j * nx + i; if (!inP(c) && !seen[c]) { seen[c] = 1; q.push(c); } }
          for (let j = 0; j < ny; j++) for (const i of [0, nx - 1]) { const c = j * nx + i; if (!inP(c) && !seen[c]) { seen[c] = 1; q.push(c); } }
          for (let h = 0; h < q.length; h++) for (let d = 0; d < 4; d++) { const n = nb(q[h], d); if (n >= 0 && !inP(n) && !seen[n]) { seen[n] = 1; q.push(n); } }
          for (let s = 0; s < N; s++) { if (inP(s) || seen[s]) continue;
            const hole = [s]; seen[s] = 2;
            for (let h = 0; h < hole.length; h++) for (let d = 0; d < 4; d++) { const n = nb(hole[h], d); if (n >= 0 && !inP(n) && !seen[n]) { seen[n] = 2; hole.push(n); } }
            if (hole.every(c => !lab[c] && !blocked[c])) { for (const c of hole) lab[c] = k; changed = true; continue; }
            // slit: BFS inside the piece from the hole's rim to the outside rim, avoiding the net's own pin cells
            const pinNear = c => dist[k][c] < KR || prot[c], from = new Int32Array(N).fill(-2), bq = [];
            for (const c of hole) for (let d = 0; d < 4; d++) { const n = nb(c, d); if (n >= 0 && inP(n) && from[n] === -2 && !pinNear(n)) { from[n] = -1; bq.push(n); } }
            let end = -1;
            for (let h = 0; h < bq.length && end < 0; h++) { const c = bq[h];
              for (let d = 0; d < 4; d++) { const n = nb(c, d); if (n < 0 || seen[n] === 1) { end = c; break; } }
              if (end >= 0) break;
              for (let d = 0; d < 4; d++) { const n = nb(c, d); if (n >= 0 && inP(n) && from[n] === -2 && !pinNear(n)) { from[n] = c; bq.push(n); } } }
            if (end >= 0) { for (let c = end; c >= 0; c = from[c]) lab[c] = 0; changed = true; }
            break; } } }   // one hole per piece per round; pieces are recomputed next round
      if (!changed) return; } };

  const trace = cells => {   // outer boundary, region on the left (CCW, Y up); null if the piece still has a hole
    const inS = new Uint8Array(N); for (const c of cells) inS[c] = 1;
    const V = (i, j) => j * (nx + 1) + i, next = new Map();
    for (const c of cells) { const i = c % nx, j = c / nx | 0, has = (di, dj) => { const a = i + di, b = j + dj; return a >= 0 && b >= 0 && a < nx && b < ny && inS[b * nx + a]; };
      if (!has(0, -1)) next.set(V(i, j), V(i + 1, j)); if (!has(1, 0)) next.set(V(i + 1, j), V(i + 1, j + 1));
      if (!has(0, 1)) next.set(V(i + 1, j + 1), V(i, j + 1)); if (!has(-1, 0)) next.set(V(i, j + 1), V(i, j)); }
    const start = next.keys().next().value, loop = [start];
    for (let v = next.get(start), g = 0; v !== start && g < next.size + 2; v = next.get(v), g++) loop.push(v);
    if (loop.length !== next.size) return null;
    const pt = v => [B.X0 + (v % (nx + 1)) * G, B.Y0 + Math.floor(v / (nx + 1)) * G], P = loop.map(pt), out = [];
    for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length];
      if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) out.push(b); }
    return out; };

  let best = null, fewest = null;
  const variants = [];
  for (const corr of [O.CORR || 2, 1]) for (const order of [[], [1, 2], [2, 1], [1], [2]]) variants.push([corr, order]);
  for (const [corr, order] of variants) {
    CORR = corr;
    const lab = new Uint8Array(N); prot = new Uint8Array(N);
    for (let c = 0; c < N; c++) lab[c] = blocked[c] ? 0 : dist[1][c] <= dist[2][c] ? 1 : 2;
    for (const k of order) connect(lab, k);
    cleanup(lab);
    const res = { pieces: [], uncovered: [], problems: [], order };
    for (const k of [1, 2]) for (const p of pieces(lab, k).list) {
      if (!p.pins.length) continue;
      const pts = trace(p.cells);
      if (!pts) { res.problems.push('a net ' + k + ' piece kept a hole - not poured'); continue; }
      res.pieces.push({ k, pts, pins: p.pins }); }
    const covered = new Set(res.pieces.flatMap(p => p.pins));
    pads.forEach((p, i) => { if (!covered.has(i)) res.uncovered.push(i); });
    const per = k => res.pieces.filter(p => p.k === k).length;
    res.traces = Math.max(0, per(1) - 1) + Math.max(0, per(2) - 1) + res.uncovered.length;
    res.vertices = res.pieces.reduce((a, p) => a + p.pts.length, 0); res.corr = corr;
    res.split = PREFER ? (per(PREFER) > 1 ? 1 : 0) : 0;
    const key = r => [r.problems.length ? 1 : 0, r.split, r.traces, r.vertices], less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
    if (!best || less(key(res), key(best))) best = res;
    const key2 = r => [r.problems.length ? 1 : 0, r.traces, r.vertices];
    if (!fewest || less(key2(res), key2(fewest))) fewest = res; }
  best.fewest = fewest;
  return best;
}

  async function show(title, rep) {
    if (rep && typeof rep === 'object') rep = Object.assign({ extension: 'alu-rev2 v0.8.1' }, rep);
    const full = JSON.stringify(rep, null, 1);
    try { console.log(title + '\n' + full); } catch (e) {}
    let txt = rep && typeof rep === 'object' ? Object.entries(rep).map(([k, v]) => k + ': ' + JSON.stringify(v)).join('\n') : String(rep);
    if (txt.length > 2500) txt = txt.slice(0, 2500) + ' ...';
    try { eda.sys_Dialog.showInformationMessage('Full report: browser console (F12).\n\n' + txt, title); } catch (e) {}
  }
  async function run(mode) {
    try { await show('ALU ' + mode + ' report', await aluBuild(eda, mode)); }
    catch (e) { await show('ALU ' + mode + ' failed', { error: String((e && e.message) || e) }); }
  }
  function activate() {}
  function aluProbe() { return run('probe'); }
  function aluDraw() { return run('draw'); }
  function aluPcbPlace() { return run('pcb'); }
  function aluSync() { return run('sync'); }
  function aluPcbShrinkCheck() { return run('shrinkCheck'); }
  function aluPcbShrink() { return run('shrink'); }
  function aluPcbPoursCheck() { return run('poursCheck'); }
  function aluPcbPours() { return run('pours'); }
  function aluPcbLayout() { return run('layout'); }
  function aluPcbFitCheck() { return run('fitCheck'); }
  function aluPcbFit() { return run('fit'); }
  function about() {
    try { eda.sys_Dialog.showInformationMessage('ALU Rev 2 v0.8.1. A1 probes the parts (changes nothing). A2 draws the whole schematic on an empty page with named stubs. A3 updates a drawn page to the current design. P1 (PCB editor) places every part on the 5 in board. P2 checks and P3 does the 5 x 7 -> 5 x 4 in shrink (top edge, P4 and the top holes stay; the rest moves north 3 in). P4 checks and P5 makes the Inner1 +5V / VDD pours. P6 lists the board layout to a CSV file. P7 checks and P8 makes the board 4 x 4 in (NW corner kept) with the parts moved in.', 'About'); } catch (e) {}
  }
  return { activate, aluProbe, aluDraw, aluPcbPlace, aluSync, aluPcbShrinkCheck, aluPcbShrink, aluPcbPoursCheck, aluPcbPours, aluPcbLayout, aluPcbFitCheck, aluPcbFit, about };
})();
