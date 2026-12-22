# Inside the Computer — Power On, Type to RAM & Save to SSD

A focused, interactive simulation styled directly after [`ayan-1829/inside-the-computer`](https://github.com/ayan-1829/inside-the-computer) showing 3 core flows:

1. **Power On Walkthrough (Standby → Desktop Ready):**
   - Standby power (blue) → Power Button signal (amber) → PSU main power rails (12V/5V/3.3V) → BIOS check (POST) → Find OS on SSD → Load OS into RAM → Monitor Desktop Ready!
   - Includes Play/Pause, Prev/Next step, Reset, and `0.5×` / `1×` / `2×` speed controls.
2. **Type Anything → Live Save in RAM (Temporary):**
   - Type any text in the live test box and watch every character animate: **Keyboard → CPU → RAM** (as hex bytes like `0x48`) and appear live inside the **Monitor Notepad**.
   - **Click the RAM stick** (or **🔍 Look Inside**) to zoom right inside a DRAM chip and step through:
     - **Character → ASCII Decimal → Hex → 8-bit Binary** (`128, 64, 32, 16, 8, 4, 2, 1` math breakdown)
     - **Row Decoder → Word Line HIGH → 8 Access Transistors ON → 8 Storage Capacitors (`1` = Charged, `0` = Empty)**
     - **⚡ Refresh Row** (Sense Amps recharge leaking capacitors) & **Test Power Cut** (all capacitors instantly drain to `0`)!
3. **Save to SSD → Power Off Proof → Reopen:**
   - Click **💾 Save to SSD** to animate bytes copying from **RAM → CPU → SSD**.
   - Click **⏻ Power Off** — watch **RAM wipe completely empty** while your saved file stays safe on the **SSD**!
   - Turn the PC back **ON** and click **Open** on your saved file to load it back from **SSD → RAM → Monitor**.

## How to Run
Open [`index.html`](index.html) directly in any browser!
