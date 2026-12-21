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

  report.problems.push('unknown mode ' + MODE);
  return report;
}

  async function show(title, rep) {
    if (rep && typeof rep === 'object') rep = Object.assign({ extension: 'alu-rev2 v0.5.1' }, rep);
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
  function about() {
    try { eda.sys_Dialog.showInformationMessage('ALU Rev 2 v0.5.1. A1 probes the parts (changes nothing). A2 draws the whole schematic on an empty page with named stubs. A3 updates a drawn page to the current design. P1 (PCB editor) places every part on the 5 in board.', 'About'); } catch (e) {}
  }
  return { activate, aluProbe, aluDraw, aluPcbPlace, aluSync, about };
})();
