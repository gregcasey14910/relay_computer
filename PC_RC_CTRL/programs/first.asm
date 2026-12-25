; Count A from 1 to 5 and halt
        ldi b,0
loop:   inc a
        mov b,a
        lwi m,5
        mov c,m2
        eor d           ; zero when B = 5
        bne loop
        hlt
