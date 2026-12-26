# The Echo Tribute Computer 9000

*How to take one of the simplest computers there is and involve everybody.*

Greg Casey, December 26, 2026

I am building a relay computer. When you turn it on, the relays are off.

This is deliberate. Relays wear out, and they are noisy, so there is a button marked RELAY for people who insist. Until you press it, a small microcontroller pretends to be the relays. It is faster, quieter and more reliable than they are, and I try not to dwell on that.

The machine is called the Echo Tribute Computer 9000, or ETC 9000. The 9000 does not measure anything. It has 4,096 bytes of memory and, with its relays doing their share, runs about three instructions per second. The ETC part is accurate: every time I thought the parts list was finished, there was an et cetera.

The latest et cetera is Claude, an artificial intelligence. I now have one of the most complicated things ever built helping me with one of the simplest.

## The simple part

The architecture is lovely, which is how you can tell it isn't mine. It follows the relay computers of Harry Porter and Paul Law, who did the hard thinking and are blameless for what follows.

There is an 8-bit data bus and a 16-bit address bus. There are four 8-bit registers, A to D, and a few 16-bit ones for addresses. The arithmetic unit has eight functions: clear, add, increment, AND, OR, XOR, NOT and shift left. There is no subtract. There is no multiply. An instruction takes at most 24 clock steps, and you can follow every one of them with a finger.

You could explain the whole thing to a patient friend over lunch. A sensible person would then pick one technology and build it.

## The part where I got involved

I could not pick one, so the plan uses all of them. The computer has nine units, and between them they cover most of the ways people have found to store a bit.

| Unit | Its simple job | What I am building it from |
| --- | --- | --- |
| A and D | Hold two bytes | Relays |
| X and Y | Hold two more bytes | More relays |
| B and C | Hold two bytes | Individual transistors |
| M | Hold an address | 1970s-style LS logic chips |
| J | Hold an address | An FPGA board that runs Linux |
| Arithmetic | Add, shift, and so on | Two 74LS181 chips |
| Incrementer | Add one | The same circuit board again |
| Memory | Remember 4,096 bytes | An Arduino UNO Q, which also runs Linux |
| Control | Tell the others what to do | An ESP32 with a touchscreen |

The J register deserves a moment. It holds 16 bits. In a trial run with the A and D registers, a request went by radio to one microcontroller, by Wi-Fi to a Linux program, and from there into the FPGA, which stored a byte. Then the answer came all the way back. The round trip took about 16 milliseconds. A relay needs about 300, so the ridiculous way was almost twenty times faster.

Memory is the newest unit, started this week. Its 4,096 bytes will be looked after by a board with at least two billion of its own, and four processor cores to help it remember where it put them.

### The wires had to go too

A normal computer connects its parts with a back panel. Mine uses radio. The units talk over ESP-NOW, a wireless protocol, across a gap of a few inches.

Moving one byte from one board to another takes four messages: please read it, here it is, please store it, I stored it. Each message is 8 bytes long. That is 32 bytes of radio traffic to move one byte to the neighbour's house, and the sender still checks the answer and asks again if it doesn't like it.

## How to add two numbers

Rube Goldberg drew machines in which a boot kicks a bucket so that a man can wipe his chin. Here is mine.

![Pencil drawing of the Echo Tribute Computer 9000 as a Rube Goldberg machine that adds 2 and 2](Echo_Tribute_Computer_9000.png)

With every board finished and in its slot, one ADD instruction will go like this:

1. The touchscreen announces, by radio, the address of the next instruction.
2. A Linux board acting as the memory looks it up and radios it back.
3. The incrementer board adds one to the address, so that we don't do this instruction forever.
4. The touchscreen decodes the instruction and finds that it says "add".
5. A row of transistors is asked for the numbers in B and C.
6. The touchscreen passes them to the arithmetic board, which has been told that this is an addition.
7. Two logic chips add the numbers. This is the only step that does any adding, and it is over almost at once.
8. The answer goes by radio to the relay board, which lets go of the old number and clacks in the new one.
9. The relay board reads its own relays, in case they weren't listening, and reports back.

The touchscreen could have done all of this by itself. I know, because today it does most of it.

## The other intelligence

Claude and I have a clear division of labour. Claude writes most of the code and has never smelled solder. I do the soldering, and I am the one who gets burned. All 70 changes saved in the project so far carry both our names, so neither of us can blame the other in writing.

It has been a real help. Together we have a BASIC compiler for a computer that can't multiply, a window on the PC that shows every register as it changes, and a circuit board schematic that was drawn by a program.

It has also fitted in with the rest of the project:

- **It tried to make the computer faster.** It moved the busiest code into the fastest memory, which is what the textbook says to do. Top speed fell from about 750 instructions per second to 640. It put the code back, found the real problem, and got past 1,000.
- **It has strong opinions about other programs.** In the middle of one job it shut down my flight monitor, a gadget that shows nearby aircraft and has nothing to do with relays. It now asks first.
- **It wrote the first draft of this article.** I asked for something funny and self-deprecating, and it was very willing to deprecate me. I then asked it to put itself in. The jokes about Claude are therefore Claude's own, and so is this sentence.

## A short history of our being wrong

**The relay that was innocent.** The first relay board uses 32 relays to hold two bytes: 16 to remember and 16 to open the doors. One bit kept failing. Claude studied the evidence and named a suspect, relay K20, with a well-argued paragraph in the debug log. I got out the soldering iron and replaced it. The test score went from 85 out of 100 to 74. The bit that used to fail sometimes now failed every time, which I suppose is a form of reliability. The culprit was a different relay.

**The memory that was too good.** For a while, several bits in the upper half of the register would store a one and then refuse to give it back. Switching off the power was the only sure cure. A register that never forgets sounds impressive until you want to store a second number.

**The machine that tests the machine.** After enough of this we made a relay tester, with its own microcontroller, a PC logger and spreadsheet reports. I fed it a relay I already knew was bad. It ran 100 cycles and confirmed, 100 times, that the relay was bad.

**The shift that wasn't.** Our code for the arithmetic board passed every test while it was only imitating the chips. Then I asked Claude what one red note on an old slide meant, and it went to check what the code would tell the real ones. Shift left would have been wrong for 65,280 of the 65,536 possible pairs of inputs. The other 256 would have been right by coincidence.

**The missing volts.** Pressing RELAY without first turning on the relays' 5-volt supply used to leave the computer stuck. Now it shows a red warning, hands the work back to the microcontroller and carries on. You can cut the power to the relays while a program is running and the relay computer does not stop. I was proud of this for about a minute, and then I thought about what it means.

## Performance, for want of a better word

The ETC 9000 can be programmed in BASIC. Multiplying two numbers takes about 230 instructions, because the hardware has never heard of multiplication. With the relays on, that is well over a minute. Printing the number 7 takes about 40 seconds.

With the relays off and the speed at MAX, the same computer runs roughly 1,000 instructions per second. The relays therefore make my relay computer about 300 times slower. They are also the only reason to look at it.

There is one more button, which turns the whole thing into a clock and thermometer. I would like to say this was not its most practical feature.

## So why do it?

Because a simple architecture is the best place to compare things. A register is a register. It has to take a number, keep it and give it back. When the job is that small, all you see is how each technology does it: the relay clacks, the transistor sits there warm and silent, and the FPGA starts up Linux.

The radio turned out to have a point as well. Each unit answers the same 8-byte messages, so the computer neither knows nor cares what is on the other end. I can pull out a pretend register, slot in a real one, and run the same program. If it breaks, the new board did it. This is the one good engineering decision in the project, and I would like it noted.

## Where it stands

As of December 26, 2026, the complete computer runs on the touchscreen board, and all 256 instruction codes pass their tests. One relay board has a real job, holding A and D. Another is waiting for its bracket. The arithmetic and transistor boards are being manufactured, and the Linux register is a bag of parts.

The last line of the project plan reads "Full program runs with no unit emulated". Its status is "Not started".

The computer works perfectly, in other words. All that remains is to replace it, one piece at a time, with something worse. Claude says this is an excellent plan.
