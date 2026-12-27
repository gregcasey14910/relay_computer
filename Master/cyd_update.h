// cyd_update.h - new programs over Wi-Fi, see cyd_update.cpp
#pragma once
void update_poll();        // net_task: is the PC there?
void update_service();     // relay_service(): what the PC wants from a relay board
