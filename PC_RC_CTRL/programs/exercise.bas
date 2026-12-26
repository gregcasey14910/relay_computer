10 REM EXERCISE THE WHOLE RELAY COMPUTER, FOR EVER. WRITTEN BY TESTS/MAKE_EXERCISE.PY
20 REM F = FAILURES IN THIS STEP, E = ALL FAILURES, N = PASS NUMBER
30 REM ASM LINES ARE RELAY COMPUTER INSTRUCTIONS; V_F IS THE BASIC VARIABLE F
40 REM --- ADDRESS 64: WHERE THE SWITCHES SEND THE COMPUTER
50 ASM "b START", "ORG 64", "PAD: ldi b,10", "rts"
60 REM --- ONE MORE FAILURE (STOPS COUNTING AT 255)
70 ASM "BAD: lwi m,V_F+1", "ldr b", "inc a", "beq BADX"
80 ASM "str a", "BADX: rts", "START: mov a,a"
90 REM --- A CARD IN SLOT 1 HOLDS A AND D FROM HERE ON ($FF10). WAIT UP TO 15 S FOR IT
100 ASM "lwi m,0xFF10", "ldi a,1", "str a", "mov16 xy,xy"
110 ASM "SL1: lwi m,0xFF10", "ldr b", "mov c,b", "orr a", "bne SL2"
120 ASM "ixy", "mov b,x", "ldi a,4", "mov c,a", "and a", "beq SL1"
130 ASM "SL2: lwi m,0xFF11", "str a", "lwi m,65298", "ldr a", "lwi m,V_O+0", "str a"
140 ASM "lwi m,65299", "ldr a", "lwi m,V_O+1", "str a"
150 ASM "lwi m,65302", "ldr a", "lwi m,V_X+0", "str a"
160 ASM "lwi m,65303", "ldr a", "lwi m,V_X+1", "str a"
170 PRINT "ECHO TRIBUTE COMPUTER 9000: EXERCISER"
180 PRINT "CONFIG SHOWS THE LEDS"
190 REM --- HALT, AND HALT WITH THE SWITCHES INTO PC: ONCE ONLY, THEY NEED YOU
200 INPUT "HALT TEST: TYPE 64"; S
210 IF S <> 64 THEN 200
220 PRINT "HALTED. NOW PRESS GO"
230 ASM "ldi b,0", "lwi m,HBACK", "mov16 xy,m", "hlt sw"
240 ASM "bl BAD", "HBACK: ldi a,10", "mov c,a", "eor a", "beq HOK"
250 ASM "bl BAD", "HOK: mov a,a"
260 L = PEEK($FF10): GOSUB 9000
400 N = N + 1: E1 = E
410 PRINT: PRINT "===== PASS "; N; " ===== SLOT 1 ";
420 REM L = 0: SLOT 1 IS EMPTY, THE CYD HOLDS A AND D
430 L = PEEK($FF10)
440 IF L = 0 THEN PRINT "EMPTY"
450 IF L <> 0 THEN PRINT "CARD IN USE"
1000 REM --- 1: ALL 64 MOVES. REGISTERS HOLD 1 TO 8, EVERY ONE IS CHECKED AFTERWARDS
1010 PRINT "1 MOVE      64 OPCODES  ";
1020 ASM "mov a,a", "lwi m,OPC", "str a", "lwi m,DN"
1030 ASM "str a", "lwi m,SN", "str a", "MV1: lwi m,OPC", "ldr a", "lwi m,MVX", "str a", "lwi m,MVZ", "str a"
1040 ASM "lwi m,DN", "ldr b", "lwi m,SN", "ldr c", "eor a", "beq MV2"
1050 ASM "mov b,c", "inc a", "MV2: mov d,a", "bl EXPP", "str d"
1060 ASM "ldi a,4", "mov d,a", "ldi a,3", "mov c,a", "lwi m,0x0708", "mov16 xy,m"
1070 ASM "lwi m,0x0506", "ldi a,1", "ldi b,2", "MVX: mov a,a"
1080 ASM "lwi m,EXP+1", "str a", "lwi m,EXP+3", "str b", "lwi m,EXP+5", "str c", "lwi m,EXP+7", "str d"
1090 ASM "mov a,x", "lwi m,EXP+13", "str a", "mov a,y", "lwi m,EXP+15", "str a"
1100 ASM "ldi a,4", "mov d,a", "ldi a,3", "mov c,a", "lwi m,0x0708", "mov16 xy,m"
1110 ASM "lwi m,0x0506", "ldi a,1", "ldi b,2", "MVZ: mov a,a"
1120 ASM "mov a,m1", "mov b,m2", "lwi m,EXP+9", "str a", "lwi m,EXP+11", "str b"
1130 ASM "lwi m,EXP", "mov16 xy,m", "MV5: mov m1,x", "mov m2,y", "ldr b", "ixy"
1140 ASM "mov m2,y", "ldr c", "ixy", "eor a", "bne MV6"
1150 ASM "mov b,y", "lwi m,15", "mov c,m2", "and a", "bne MV5"
1160 ASM "b MV7", "MV6: bl BAD", "MV7: lwi m,DN", "ldr b", "inc d", "bl EXPP", "str d"
1170 ASM "lwi m,OPC", "ldr b", "inc a", "str a"
1180 ASM "lwi m,SN", "ldr b", "inc a", "str a"
1190 ASM "mov b,a", "lwi m,8", "mov c,m2", "eor a", "bne MV1"
1200 ASM "lwi m,SN", "str a", "lwi m,DN", "ldr b", "inc a", "str a"
1210 ASM "mov b,a", "lwi m,8", "mov c,m2", "eor a", "bne MV1"
1220 ASM "b MVEND", "EXPP: lwi m,DN", "ldr b", "shl a", "lwi m,EXP", "mov c,m2", "mov b,a", "orr a", "mov m2,a", "rts"
1230 ASM "OPC: DB 0", "DN: DB 0", "SN: DB 0", "MVEND: mov a,a"
1240 GOSUB 9000
2000 REM --- 2: SET A AND SET B, -16 TO 15
2010 PRINT "2 SET A,B   64 OPCODES  ";
2020 ASM "ldi a,-16", "lwi m,OPC", "str a", "SB1: lwi m,OPC", "ldr b", "lwi m,31", "mov c,m2", "and a", "mov b,a"
2030 ASM "lwi m,0x40", "mov c,m2", "orr a", "lwi m,SBA", "str a"
2040 ASM "lwi m,0x60", "mov c,m2", "orr a", "lwi m,SBB", "str a"
2050 ASM "SBA: ldi a,0", "SBB: ldi b,0", "mov c,a", "eor d", "lwi m,OPC", "ldr c", "eor a"
2060 ASM "mov b,d", "mov c,a", "orr a", "beq SB2"
2070 ASM "bl BAD", "SB2: lwi m,OPC", "ldr b", "inc a", "str a"
2080 ASM "mov b,a", "lwi m,16", "mov c,m2", "eor a", "bne SB1"
2090 GOSUB 9000
3000 REM --- 3: THE ALU INTO A AND INTO D, WITH ALL FLAGS. ROWS OF ATB: B, C, RESULT, FLAGS
3010 PRINT "3 ALU       16 OPCODES  ";
3020 ASM "lwi m,ATB", "mov a,m2", "lwi m,AP", "str a"
3030 ASM "AL1: lwi m,AP", "ldr a", "lwi m,ATB", "mov m2,a"
3040 ASM "ldr b", "mov16 xy,m", "ixy", "mov m2,y", "ldr c"
3050 ASM "ALX: clr a", "bl FLG", "mov d,m2", "lwi m,FL1", "str d"
3060 ASM "ALY: clr d", "bl FLG", "mov b,m2", "lwi m,RS1", "str a"
3070 ASM "lwi m,FL1", "ldr c", "eor a", "bne ALB"
3080 ASM "lwi m,AP", "ldr a", "lwi m,ATB", "mov m2,a", "mov16 xy,m", "ixy", "ixy"
3090 ASM "mov m2,y", "ldr a", "ixy", "mov m2,y", "ldr c", "mov x,a"
3100 ASM "eor a", "bne ALB", "mov b,x", "mov c,d", "eor a", "bne ALB"
3110 ASM "lwi m,RS1", "ldr c", "eor a", "beq ALN"
3120 ASM "ALB: bl BAD", "ALN: lwi m,ALX", "ldr b", "inc a", "mov b,a", "lwi m,0x87", "mov c,m2", "and a"
3130 ASM "lwi m,ALX", "str a", "mov b,a", "lwi m,8", "mov c,m2", "orr a", "lwi m,ALY", "str a"
3140 ASM "lwi m,AP", "ldr b", "ldi a,4", "mov c,a", "add a", "str a", "bne AL1"
3150 ASM "b ALEND", "FLG: bmi FL5", "bcs FL3", "beq FL2"
3160 ASM "lwi m,2", "rts", "FL2: lwi m,4", "rts"
3170 ASM "FL3: beq FL4", "lwi m,10", "rts", "FL4: lwi m,12", "rts"
3180 ASM "FL5: bcs FL6", "lwi m,18", "rts", "FL6: lwi m,26", "rts"
3190 ASM "AP: DB 0", "FL1: DB 0", "RS1: DB 0"
3200 ASM "ALHERE: ORG 0xEA0", "ATB: DB 0x5A,0xA6,0x00,0x04,0x5A,0xA6,0x00,0x0C,0x5A,0xA6,0x5B,0x02,0x5A,0xA6,0x02,0x02"
3210 ASM "DB 0x5A,0xA6,0xFE,0x12,0x5A,0xA6,0xFC,0x12,0x5A,0xA6,0xA5,0x12,0x5A,0xA6,0xB4,0x12"
3220 ASM "DB 0xFF,0x01,0x00,0x04,0xFF,0x01,0x00,0x0C,0xFF,0x01,0x00,0x0C,0xFF,0x01,0x01,0x02"
3230 ASM "DB 0xFF,0x01,0xFF,0x12,0xFF,0x01,0xFE,0x12,0xFF,0x01,0x00,0x04,0xFF,0x01,0xFE,0x1A"
3240 ASM "DB 0x35,0x4A,0x00,0x04,0x35,0x4A,0x7F,0x02,0x35,0x4A,0x36,0x02,0x35,0x4A,0x00,0x04"
3250 ASM "DB 0x35,0x4A,0x7F,0x02,0x35,0x4A,0x7F,0x02,0x35,0x4A,0xCA,0x12,0x35,0x4A,0x6A,0x02"
3260 ASM "ORG ALHERE", "ALEND: mov a,a"
3270 GOSUB 9000
4000 REM --- 4: LOAD, STORE, 16-BIT MOVES, SWITCHES, XY + 1
4010 PRINT "4 LOAD STORE MOVE16 19 OPCODES  ";
4020 ASM "ldi a,4", "mov d,a", "ldi a,3", "mov c,a", "ldi b,2", "ldi a,1"
4030 ASM "lwi m,TC", "str a", "lwi m,TC+1", "str b", "lwi m,TC+2", "str c", "lwi m,TC+3", "str d"
4040 ASM "mov a,a", "mov b,b", "mov c,c", "mov d,d"
4050 ASM "lwi m,TC+3", "ldr a", "lwi m,TC+2", "ldr b", "lwi m,TC+1", "ldr c", "lwi m,TC", "ldr d"
4060 ASM "mov x,a", "mov y,d", "mov d,c", "lwi m,3", "mov c,m2", "eor a", "bne TRB"
4070 ASM "mov b,d", "lwi m,2", "mov c,m2", "eor a", "bne TRB"
4080 ASM "lwi m,0x0401", "mov b,x", "mov c,m1", "eor d", "mov b,y", "mov c,m2", "eor a"
4090 ASM "mov b,a", "mov c,d", "orr a", "bne TRB"
4100 ASM "lwi m,0x1234", "mov16 xy,m", "lwi m,0x1234", "mov b,x", "mov c,m1", "eor d", "mov b,y", "mov c,m2", "eor a"
4110 ASM "mov b,a", "mov c,d", "orr a", "bne TRB"
4120 ASM "mov16 xy,xy", "lwi m,0", "mov b,x", "mov c,m1", "eor d", "mov b,y", "mov c,m2", "eor a"
4130 ASM "mov b,a", "mov c,d", "orr a", "bne TRB"
4140 ASM "lwi j,0x2345", "mov16 xy,j", "lwi m,0x2345", "mov b,x", "mov c,m1", "eor d", "mov b,y", "mov c,m2", "eor a"
4150 ASM "mov b,a", "mov c,d", "orr a", "bne TRB"
4160 ASM "lwi m,0x00FF", "mov16 xy,m", "ixy", "lwi m,0x0100", "mov b,x", "mov c,m1", "eor d", "mov b,y", "mov c,m2", "eor a"
4170 ASM "mov b,a", "mov c,d", "orr a", "bne TRB"
4180 ASM "lwi m,0xFFFF", "mov16 xy,m", "ixy", "lwi m,0", "mov b,x", "mov c,m1", "eor d", "mov b,y", "mov c,m2", "eor a"
4190 ASM "mov b,a", "mov c,d", "orr a", "bne TRB"
4200 ASM "mov16 xy,sw", "lwi m,PAD", "mov b,x", "mov c,m1", "eor d", "mov b,y", "mov c,m2", "eor a"
4210 ASM "mov b,a", "mov c,d", "orr a", "bne TRB"
4220 ASM "ldsw a", "ldsw d", "mov b,a", "mov c,d", "eor a", "bne TRB"
4230 ASM "lwi m,PAD", "mov c,m2", "eor a", "bne TRB"
4240 ASM "lwi m,TQ1", "mov16 pc,m", "b TRB", "TQ1: lwi j,TQ2", "mov16 pc,j", "b TRB"
4250 ASM "TQ2: lwi m,TQ3", "mov16 xy,m", "ldi b,0", "mov16 pc,sw"
4260 ASM "b TRB", "TQ3: ldi a,10", "mov c,a", "eor a", "beq TRZ"
4270 ASM "TRB: bl BAD", "b TRZ", "TC: RES 4", "TRZ: mov a,a"
4280 GOSUB 9000
5000 REM --- 5: ALL 64 JUMPS, CALLS AND LOADS OF M OR J, EACH WITH 4 SETS OF FLAGS
5010 PRINT "5 GOTO CALL 64 OPCODES  ";
5020 ASM "lwi m,0xC0", "mov a,m2", "lwi m,GTX", "str a"
5030 ASM "lwi m,GTT", "mov a,m1", "mov b,m2", "lwi m,GTJ+1", "str a", "lwi m,GTJ+2", "str b", "lwi m,EM2", "str b"
5040 ASM "lwi m,GTB", "mov a,m2", "lwi m,GK", "str a"
5050 ASM "GT1: lwi m,GTX", "ldr b", "ldi a,1", "mov c,a", "and a", "beq GT2"
5060 ASM "lwi m,GTN", "mov a,m2", "GT2: lwi m,EY2", "str a"
5070 ASM "GT3: lwi m,GK", "ldr a", "lwi m,GTB", "mov m2,a", "mov16 xy,m", "ixy", "ixy"
5080 ASM "mov m2,y", "ldr c", "lwi m,GTX", "ldr b", "and a", "beq GT4"
5090 ASM "ldi a,1", "GT4: lwi m,ETK", "str a", "lwi m,GK", "ldr a", "lwi m,GTB", "mov m2,a", "ldr b", "mov16 xy,m", "ixy", "mov m2,y", "ldr c"
5100 ASM "lwi m,0", "mov16 xy,m", "GTJ: lwi j,GTT", "add a"
5110 ASM "GTX: lwi m,GTT", "GTN: ldi b,0", "b GTC", "GTF: ldi b,2", "b GTC"
5120 ASM "GTT: ldi b,1", "GTC: mov d,m2", "mov a,y", "lwi m,RS1", "str a"
5130 ASM "lwi m,ETK", "ldr c", "eor a", "bne GTE"
5140 ASM "mov b,d", "lwi m,EM2", "ldr c", "eor a", "bne GTE"
5150 ASM "lwi m,RS1", "ldr b", "lwi m,EY2", "ldr c", "eor a", "beq GTL"
5160 ASM "GTE: bl BAD", "GTL: lwi m,GK", "ldr b", "ldi a,4", "mov c,a", "add a", "str a"
5170 ASM "mov b,a", "lwi m,GTB+16", "mov c,m2", "eor a", "bne GT3"
5180 ASM "lwi m,GTB", "mov a,m2", "lwi m,GK", "str a"
5190 ASM "lwi m,GTX", "ldr b", "inc a", "str a", "beq GTZ"
5200 ASM "mov b,a", "lwi m,0xE0", "mov c,m2", "eor a", "bne GT1"
5210 ASM "lwi m,EM2", "str a", "lwi m,GTF", "mov a,m1", "mov b,m2", "lwi m,GTJ+1", "str a", "lwi m,GTJ+2", "str b"
5220 ASM "b GT1", "GK: DB 0", "ETK: DB 0", "EM2: DB 0", "EY2: DB 0"
5230 ASM "GTZ: mov a,a"
5240 GOSUB 9000
6000 REM --- 6: ALL 4096 BYTES. EACH IS INVERTED, READ, PUT BACK, READ. MT2 TESTS THE PAGE OF MT1
6010 PRINT "6 MEMORY 0000-0FFF, 256 EACH: ";
6020 FOR P = 0 TO 15
6030 ASM "lwi m,V_P+1", "ldr b", "mov x,b", "mov y,y"
6040 ASM "lwi m,MT1", "mov c,m1", "eor a", "beq MT2"
6050 ASM "b MT1", "ALIGN 32", "MT1: mov m1,x", "mov m2,y", "ldr b", "not a", "str a", "ldr c"
6060 ASM "str b", "ldr b", "add d", "mov b,d", "inc d", "bne MTE"
6070 ASM "ixy", "mov c,c", "mov b,y", "orr a", "bne MT1"
6080 ASM "b MTX", "MTE: bl BAD", "MTX: mov a,a"
6090 IF F = 0 THEN PRINT "#";
6100 IF F <> 0 THEN PRINT "X";
6110 NEXT P
6120 PRINT " ";
6130 GOSUB 9000
7000 REM --- 7: 32 VALUES IN A, THE INVERSE IN D, THROUGH THE RADIO AND BACK
7010 PRINT "7 ESP-NOW   32 VALUES IN A AND D  ";
7020 IF L = 0 THEN PRINT "NO CARD, SKIPPED": GOTO 8000
7030 ASM "mov x,x", "ES1: mov b,x", "not a", "mov d,a", "mov a,x"
7040 ASM "mov b,b", "mov c,c", "mov b,a", "mov c,d", "eor a"
7050 ASM "mov b,a", "inc a", "beq ES2", "bl BAD"
7060 ASM "b ES3", "ES2: lwi m,8", "mov c,m2", "mov b,x", "add a", "mov x,a", "bne ES1"
7070 ASM "ES3: mov a,a"
7080 GOSUB 9000
8000 REM --- 8: THE LEDS. 8 REGISTERS = 8 COLUMNS OF 8 DOTS ON THE CONFIG SCREEN
8010 PRINT "8 LEDS ON THE CONFIG SCREEN: ETC9000 RELAY"
8020 FOR Q = 0 TO 96 STEP 8
8030 GOSUB 8500
8040 NEXT Q
8050 FOR R = 104 TO 152 STEP 16
8060 FOR T = 1 TO 3
8070 Q = R: GOSUB 8500
8080 Q = R + 8: GOSUB 8500
8090 NEXT T
8100 NEXT R
8110 GOTO 8700
8500 REM SHOW 8 BYTES OF TXT FROM Q ON, HELD FOR 7 ROUNDS; J RUNS A LIGHT DOWN ITS COLUMNS
8510 ASM "lwi m,V_Q+1", "ldr a", "lwi m,TXT", "mov m2,a", "mov16 xy,m", "ixy", "ixy", "ixy", "ixy"
8520 ASM "mov m2,y", "ldr a", "ixy", "mov m2,y", "ldr b", "ixy", "mov m2,y", "ldr c", "ixy", "mov m2,y", "ldr d"
8530 ASM "lwi m,SHM+1", "str a", "lwi m,SHM+2", "str b", "lwi m,SHX+1", "str c", "lwi m,SHX+2", "str d"
8540 ASM "lwi m,V_Q+1", "ldr a", "lwi m,TXT", "mov m2,a", "mov16 xy,m"
8550 ASM "ldr a", "ixy", "mov m2,y", "ldr d", "ixy", "mov m2,y", "ldr b", "ixy", "mov m2,y", "ldr c"
8560 ASM "lwi m,SHA+2", "str a", "lwi m,SHB+2", "str b", "lwi m,2", "mov a,m2", "lwi m,HC", "str a"
8570 ASM "SHX: lwi m,0", "mov16 xy,m", "SHA: lwi m,0", "mov a,m2"
8580 ASM "SHB: lwi m,0", "mov b,m2", "SHM: lwi m,0"
8590 ASM "lwi j,0x8080", "lwi j,0x4040", "lwi j,0x2020", "lwi j,0x1010"
8600 ASM "lwi j,0x0808", "lwi j,0x0404", "lwi j,0x0202", "lwi j,0x0101"
8610 ASM "lwi j,0x0101", "lwi j,0x0202", "lwi j,0x0404", "lwi j,0x0808"
8620 ASM "lwi j,0x1010", "lwi j,0x2020", "lwi j,0x4040", "lwi j,0x8080"
8630 ASM "lwi m,HC", "ldr b", "shl a", "str a", "bne SHA"
8640 ASM "b SHEND", "HC: DB 0", "SHEND: mov a,a"
8650 RETURN
8700 REM --- 9: A SIERPINSKI TRIANGLE: A STAR WHERE (COLUMN AND NOT ROW) IS 0
8710 PRINT "9 SIERPINSKI"
8720 ASM "mov x,x", "SP1: mov y,x", "SP2: mov b,y", "lwi m,15", "mov c,m2", "eor a", "beq SP3"
8730 ASM "lwi m,32", "mov a,m2", "lwi m,0xFF00", "str a"
8740 ASM "mov b,y", "inc a", "mov y,a", "b SP2"
8750 ASM "SP3: mov y,y", "SP4: mov b,x", "not a", "mov c,a", "mov b,y", "and a", "lwi m,32", "bne SP5"
8760 ASM "lwi m,42", "SP5: mov a,m2", "lwi m,0xFF00", "str a", "lwi m,32", "mov a,m2", "lwi m,0xFF00", "str a"
8770 ASM "mov b,x", "mov c,y", "eor a", "beq SP6"
8780 ASM "mov b,y", "inc a", "mov y,a", "b SP4"
8790 ASM "SP6: ldi a,10", "lwi m,0xFF00", "str a", "mov b,x", "inc a", "mov x,a", "mov b,a", "lwi m,16", "mov c,m2", "eor a", "bne SP1"
8800 REM --- REPORT, THEN AGAIN
8810 PRINT "PASS "; N; ": 229 OPCODES. FAILURES: "; E - E1; ", TOTAL "; E
8820 GOTO 400
9000 REM --- PASS OR FAIL, AND COUNT. WITH A CARD: ITS MESSAGES SINCE THE LAST REPORT
9010 IF L = 0 THEN 9250
9020 O1 = O: X1 = X: POKE $FF11, 0
9030 ASM "lwi m,65298", "ldr a", "lwi m,V_O+0", "str a"
9040 ASM "lwi m,65299", "ldr a", "lwi m,V_O+1", "str a"
9050 ASM "lwi m,65302", "ldr a", "lwi m,V_X+0", "str a"
9060 ASM "lwi m,65303", "ldr a", "lwi m,V_X+1", "str a"
9070 X1 = X - X1: F = F + X1
9080 REM ABOVE 3: THE RELAYS HAVE GIVEN UP, NO POWER OR FAULTY (THE CYD SAYS WHICH). TELL IT ONCE
9090 IF PEEK($FF10) > 3 THEN F = F + 1: POKE $FF10, 1: PRINT "RELAYS OFF: POWER?  ";
9100 PRINT O - O1; " MESSAGES, "; X1; " LOST  ";
9200 IF PEEK($FF10) = 0 THEN F = F + 1: PRINT "CARD GONE  ";
9250 IF F = 0 THEN PRINT "PASS": RETURN
9260 PRINT "FAIL "; F
9270 E = E + F: F = 0
9280 RETURN
9500 REM --- THE SECOND MEMORY TESTER, FAR FROM THE FIRST
9510 ASM "ALIGN 32", "MT2: mov m1,x", "mov m2,y", "ldr b", "not a", "str a", "ldr c"
9520 ASM "str b", "ldr b", "add d", "mov b,d", "inc d", "bne MTE"
9530 ASM "ixy", "mov c,c", "mov b,y", "orr a", "bne MT2"
9540 ASM "b MTX"
9550 REM --- LED PICTURES, A BYTE PER COLUMN, THEN THE TABLES OF STEPS 5 AND 1
9560 ASM "LDHERE: ORG 0xF00", "TXT: DB 0,254,146,146,146,130,0,0,0,192,128,254,128,192,0,0"
9570 ASM "DB 0,124,130,130,130,68,0,0,0,98,146,146,148,120,0,0"
9580 ASM "DB 0,124,138,146,162,124,0,0,0,124,138,146,162,124,0,0"
9590 ASM "DB 0,124,138,146,162,124,0,0,0,0,0,0,0,0,0,0"
9600 ASM "DB 0,254,144,152,148,98,0,0,0,254,146,146,146,130,0,0"
9610 ASM "DB 0,254,2,2,2,2,0,0,0,62,72,136,72,62,0,0"
9620 ASM "DB 0,192,32,30,32,192,0,0,50,116,218,244,244,218,116,50"
9630 ASM "DB 52,122,208,248,248,208,122,52,48,120,124,62,62,124,120,48"
9640 ASM "DB 0,0,48,24,24,48,0,0,60,126,255,223,247,231,66,0"
9650 ASM "DB 60,126,255,223,247,247,118,52,255,129,189,165,165,189,129,255"
9660 ASM "DB 0,126,66,90,90,66,126,0"
9670 ASM "ORG 0xFE0", "GTB: DB 1,1,2,0, 0,0,4,0, 255,2,10,0, 128,0,18,0", "EXP: DB 1,0,2,0,3,0,4,0,5,0,6,0,7,0,8,0", "ORG LDHERE"
