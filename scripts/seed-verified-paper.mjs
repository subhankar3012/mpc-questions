import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://wkrdiyrtylwyhuhumcik.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg'
);

export const verifiedHtml = `<div class="paper-section">
  <h3 class="section-title">Computer System Architecture (CA-1.3): Examination Questions</h3>

  <div class="question-item" id="q-1" itemscope itemtype="https://schema.org/Question">
    <div class="q-meta">
      <span class="q-num">Q.1</span>
      <span class="q-marks">[7.5 &times; 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>
          Draw the block diagram of a basic CPU/computer system and explain the role of the Control Unit, ALU, Registers and Bus.
          <figure class="q-diagram my-3">
            <svg viewBox="0 0 520 250" class="w-full max-w-lg mx-auto rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] shadow-2xs" role="img" aria-label="Block diagram of basic CPU and computer system">
              <rect x="20" y="20" width="280" height="210" rx="8" fill="#FFFFFF" stroke="#081C2C" stroke-width="2" />
              <text x="35" y="42" font-family="monospace" font-size="11" font-weight="bold" fill="#081C2C">CENTRAL PROCESSING UNIT (CPU)</text>
              <rect x="35" y="55" width="120" height="45" rx="5" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5" />
              <text x="95" y="77" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E40AF" text-anchor="middle">Control Unit (CU)</text>
              <text x="95" y="90" font-family="sans-serif" font-size="9" fill="#3B82F6" text-anchor="middle">Timing &amp; Signals</text>
              <polygon points="35,115 155,115 145,165 45,165" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5" />
              <text x="95" y="145" font-family="sans-serif" font-size="11" font-weight="bold" fill="#92400E" text-anchor="middle">ALU</text>
              <rect x="175" y="55" width="110" height="110" rx="5" fill="#F1F5F9" stroke="#64748B" stroke-width="1.5" />
              <text x="230" y="73" font-family="sans-serif" font-size="10" font-weight="bold" fill="#0F172A" text-anchor="middle">Registers</text>
              <line x1="175" y1="80" x2="285" y2="80" stroke="#CBD5E1" stroke-width="1" />
              <text x="185" y="96" font-family="monospace" font-size="9" fill="#334155">PC: 0x0100</text>
              <text x="185" y="112" font-family="monospace" font-size="9" fill="#334155">IR: ADD R1, R2</text>
              <text x="185" y="128" font-family="monospace" font-size="9" fill="#334155">MAR / MBR</text>
              <text x="185" y="144" font-family="monospace" font-size="9" fill="#334155">AC / Gen Regs</text>
              <rect x="35" y="180" width="250" height="20" rx="4" fill="#E2E8F0" stroke="#475467" stroke-width="1" stroke-dasharray="3 2" />
              <text x="160" y="194" font-family="monospace" font-size="9" font-weight="bold" fill="#334155" text-anchor="middle">Internal CPU Bus</text>
              <line x1="300" y1="75" x2="360" y2="75" stroke="#2563EB" stroke-width="2" />
              <line x1="300" y1="125" x2="360" y2="125" stroke="#D97706" stroke-width="2" />
              <line x1="300" y1="190" x2="360" y2="190" stroke="#059669" stroke-width="2" />
              <text x="330" y="68" font-family="monospace" font-size="8" fill="#2563EB" text-anchor="middle">Control</text>
              <text x="330" y="118" font-family="monospace" font-size="8" fill="#D97706" text-anchor="middle">Address</text>
              <text x="330" y="183" font-family="monospace" font-size="8" fill="#059669" text-anchor="middle">Data</text>
              <rect x="360" y="30" width="140" height="85" rx="6" fill="#FFFFFF" stroke="#081C2C" stroke-width="1.5" />
              <text x="430" y="55" font-family="sans-serif" font-size="11" font-weight="bold" fill="#081C2C" text-anchor="middle">Main Memory</text>
              <text x="430" y="72" font-family="sans-serif" font-size="9" fill="#667085" text-anchor="middle">(RAM / ROM)</text>
              <text x="430" y="95" font-family="monospace" font-size="8" fill="#2563EB" text-anchor="middle">Instructions &amp; Data</text>
              <rect x="360" y="135" width="140" height="85" rx="6" fill="#FFFFFF" stroke="#081C2C" stroke-width="1.5" />
              <text x="430" y="165" font-family="sans-serif" font-size="11" font-weight="bold" fill="#081C2C" text-anchor="middle">I/O Devices</text>
              <text x="430" y="182" font-family="sans-serif" font-size="9" fill="#667085" text-anchor="middle">Keyboard, Display, Disk</text>
              <text x="430" y="202" font-family="monospace" font-size="8" fill="#059669" text-anchor="middle">Interfaces &amp; Ports</text>
            </svg>
            <figcaption class="mt-1 text-center font-mono text-[11px] text-[#667085]">Figure 1: Basic Computer System &amp; CPU Architecture (CU, ALU, Registers, and System Bus)</figcaption>
          </figure>
        </li>
        <li>Differentiate between SOP (Sum of Products) and POS (Product of Sums) simplification using K-maps.</li>
      </ol>
      <div class="or-divider"><span>OR</span></div>
      <ol type="i" start="3" class="sub-questions">
        <li>Explain how addition and subtraction are performed using two's complement representation? <span class="q-marks-inline">[7.5 Marks]</span></li>
        <li>Explain the 32-bit (single-precision) IEEE 754 floating-point format (sign, exponent, mantissa) representation. <span class="q-marks-inline">[7.5 Marks]</span></li>
      </ol>
    </div>
  </div>

  <div class="question-item" id="q-2" itemscope itemtype="https://schema.org/Question">
    <div class="q-meta">
      <span class="q-num">Q.2</span>
      <span class="q-marks">[7.5 &times; 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>
          Define instruction format. Draw different types of instruction formats. Draw the instruction cycle and write down the microinstructions in different stages of the instruction cycle.
          <figure class="q-diagram my-3">
            <svg viewBox="0 0 520 220" class="w-full max-w-lg mx-auto rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] shadow-2xs" role="img" aria-label="Instruction formats and instruction cycle flow">
              <g transform="translate(15, 15)">
                <text x="0" y="12" font-family="monospace" font-size="10" font-weight="bold" fill="#081C2C">A. INSTRUCTION FORMATS</text>
                <rect x="0" y="22" width="55" height="20" fill="#EFF6FF" stroke="#2563EB" /><text x="27" y="35" font-family="monospace" font-size="8" fill="#1E40AF" text-anchor="middle">Opcode</text>
                <rect x="55" y="22" width="60" height="20" fill="#F8FAFC" stroke="#94A3B8" /><text x="85" y="35" font-family="monospace" font-size="8" fill="#334155" text-anchor="middle">Dest (R1)</text>
                <rect x="115" y="22" width="60" height="20" fill="#F8FAFC" stroke="#94A3B8" /><text x="145" y="35" font-family="monospace" font-size="8" fill="#334155" text-anchor="middle">Src1 (R2)</text>
                <rect x="175" y="22" width="60" height="20" fill="#F8FAFC" stroke="#94A3B8" /><text x="205" y="35" font-family="monospace" font-size="8" fill="#334155" text-anchor="middle">Src2 (R3)</text>
                <rect x="0" y="48" width="75" height="20" fill="#EFF6FF" stroke="#2563EB" /><text x="37" y="61" font-family="monospace" font-size="8" fill="#1E40AF" text-anchor="middle">Opcode</text>
                <rect x="75" y="48" width="80" height="20" fill="#F8FAFC" stroke="#94A3B8" /><text x="115" y="61" font-family="monospace" font-size="8" fill="#334155" text-anchor="middle">Dest / Src1</text>
                <rect x="155" y="48" width="80" height="20" fill="#F8FAFC" stroke="#94A3B8" /><text x="195" y="61" font-family="monospace" font-size="8" fill="#334155" text-anchor="middle">Src2</text>
                <rect x="0" y="74" width="95" height="20" fill="#EFF6FF" stroke="#2563EB" /><text x="47" y="87" font-family="monospace" font-size="8" fill="#1E40AF" text-anchor="middle">Opcode</text>
                <rect x="95" y="74" width="140" height="20" fill="#F8FAFC" stroke="#94A3B8" /><text x="165" y="87" font-family="monospace" font-size="8" fill="#334155" text-anchor="middle">Address (AC implicit)</text>
                <rect x="0" y="100" width="235" height="20" fill="#EFF6FF" stroke="#2563EB" /><text x="117" y="113" font-family="monospace" font-size="8" fill="#1E40AF" text-anchor="middle">Opcode Only (Stack TOS implicit)</text>
              </g>
              <g transform="translate(280, 15)">
                <text x="0" y="12" font-family="monospace" font-size="10" font-weight="bold" fill="#081C2C">B. INSTRUCTION CYCLE</text>
                <rect x="20" y="24" width="180" height="28" rx="5" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.2" />
                <text x="110" y="37" font-family="sans-serif" font-size="9" font-weight="bold" fill="#1E40AF" text-anchor="middle">1. Fetch Cycle</text>
                <text x="110" y="48" font-family="monospace" font-size="7.5" fill="#2563EB" text-anchor="middle">MAR &larr; PC; IR &larr; M[MAR]; PC++</text>
                <line x1="110" y1="52" x2="110" y2="60" stroke="#475467" stroke-width="1.5" />
                <rect x="20" y="60" width="180" height="28" rx="5" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2" />
                <text x="110" y="73" font-family="sans-serif" font-size="9" font-weight="bold" fill="#92400E" text-anchor="middle">2. Decode Cycle</text>
                <text x="110" y="84" font-family="monospace" font-size="7.5" fill="#B45309" text-anchor="middle">CU decodes Opcode &amp; Effective Address</text>
                <line x1="110" y1="88" x2="110" y2="96" stroke="#475467" stroke-width="1.5" />
                <rect x="20" y="96" width="180" height="28" rx="5" fill="#D1FAE5" stroke="#059669" stroke-width="1.2" />
                <text x="110" y="109" font-family="sans-serif" font-size="9" font-weight="bold" fill="#065F46" text-anchor="middle">3. Execute Cycle</text>
                <text x="110" y="120" font-family="monospace" font-size="7.5" fill="#047857" text-anchor="middle">ALU executes micro-operation</text>
                <line x1="110" y1="124" x2="110" y2="132" stroke="#475467" stroke-width="1.5" />
                <rect x="20" y="132" width="180" height="28" rx="5" fill="#F1F5F9" stroke="#64748B" stroke-width="1.2" />
                <text x="110" y="145" font-family="sans-serif" font-size="9" font-weight="bold" fill="#334155" text-anchor="middle">4. Interrupt Cycle</text>
                <text x="110" y="156" font-family="monospace" font-size="7.5" fill="#475467" text-anchor="middle">Save PC to stack; jump to ISR</text>
                <path d="M 200,146 L 215,146 L 215,38 L 202,38" fill="none" stroke="#64748B" stroke-width="1.2" stroke-dasharray="3 2" />
              </g>
            </svg>
            <figcaption class="mt-1 text-center font-mono text-[11px] text-[#667085]">Figure 2: Instruction Formats and the 4-Stage Instruction Cycle</figcaption>
          </figure>
        </li>
        <li>Why is addressing mode required for instructions? Explain different addressing modes and their effective address calculation using suitable examples.</li>
      </ol>
      <div class="or-divider"><span>OR</span></div>
      <ol type="i" class="sub-questions">
        <li>Describe the design and working of a micro-programmed control unit. <span class="q-marks-inline">[7.5 Marks]</span></li>
        <li>Explain the fundamental operations performed by an Arithmetic Logic Unit (ALU). <span class="q-marks-inline">[7.5 Marks]</span></li>
      </ol>
    </div>
  </div>

  <div class="question-item" id="q-3" itemscope itemtype="https://schema.org/Question">
    <div class="q-meta">
      <span class="q-num">Q.3</span>
      <span class="q-marks">[7.5 &times; 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>
          Explain the memory hierarchy with a suitable diagram illustrating capacity, speed, and cost tradeoffs.
          <figure class="q-diagram my-3">
            <svg viewBox="0 0 480 190" class="w-full max-w-lg mx-auto rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] shadow-2xs" role="img" aria-label="Memory Hierarchy Pyramid">
              <polygon points="240,15 190,50 290,50" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5" />
              <text x="240" y="38" font-family="sans-serif" font-size="9" font-weight="bold" fill="#1E40AF" text-anchor="middle">CPU Registers (&lt; 1 KB)</text>
              <polygon points="190,50 145,90 335,90 290,50" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5" />
              <text x="240" y="70" font-family="sans-serif" font-size="10" font-weight="bold" fill="#92400E" text-anchor="middle">Cache (L1, L2, L3 SRAM)</text>
              <text x="240" y="83" font-family="sans-serif" font-size="8" fill="#B45309" text-anchor="middle">KB to MBs &bull; Access ~1-10 ns</text>
              <polygon points="145,90 100,130 380,130 335,90" fill="#DCFCE7" stroke="#16A34A" stroke-width="1.5" />
              <text x="240" y="110" font-family="sans-serif" font-size="10" font-weight="bold" fill="#166534" text-anchor="middle">Main Memory (DRAM)</text>
              <text x="240" y="123" font-family="sans-serif" font-size="8" fill="#15803D" text-anchor="middle">8 GB - 64 GB &bull; Access ~50-100 ns</text>
              <polygon points="100,130 50,170 430,170 380,130" fill="#F1F5F9" stroke="#64748B" stroke-width="1.5" />
              <text x="240" y="150" font-family="sans-serif" font-size="10" font-weight="bold" fill="#1E293B" text-anchor="middle">Secondary Storage (SSD / NVMe / HDD)</text>
              <text x="240" y="163" font-family="sans-serif" font-size="8" fill="#475467" text-anchor="middle">512 GB - 2 TB &bull; Access ~10 &mu;s - 10 ms</text>
              <line x1="30" y1="160" x2="30" y2="25" stroke="#DC2626" stroke-width="2" />
              <polygon points="30,18 25,28 35,28" fill="#DC2626" />
              <text x="22" y="95" font-family="monospace" font-size="8" font-weight="bold" fill="#DC2626" transform="rotate(-90 22,95)" text-anchor="middle">&uarr; SPEED &amp; COST / BIT</text>
              <line x1="450" y1="25" x2="450" y2="160" stroke="#2563EB" stroke-width="2" />
              <polygon points="450,167 445,157 455,157" fill="#2563EB" />
              <text x="458" y="95" font-family="monospace" font-size="8" font-weight="bold" fill="#2563EB" transform="rotate(90 458,95)" text-anchor="middle">&darr; CAPACITY &amp; ACCESS TIME</text>
            </svg>
            <figcaption class="mt-1 text-center font-mono text-[11px] text-[#667085]">Figure 3: Computer Memory Hierarchy showing Speed, Cost, and Capacity Tradeoffs</figcaption>
          </figure>
        </li>
        <li>
          Define mapping techniques in cache memory. Explain direct mapping techniques in cache memory using a suitable block diagram.
          <figure class="q-diagram my-3">
            <svg viewBox="0 0 500 170" class="w-full max-w-lg mx-auto rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] shadow-2xs" role="img" aria-label="Cache Memory Direct Mapping Scheme">
              <g transform="translate(20, 20)">
                <text x="0" y="0" font-family="monospace" font-size="9" font-weight="bold" fill="#081C2C">CPU MEMORY ADDRESS (16-bit)</text>
                <rect x="0" y="8" width="80" height="26" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.2" />
                <text x="40" y="24" font-family="monospace" font-size="9" fill="#1E40AF" text-anchor="middle">TAG (s-r)</text>
                <rect x="80" y="8" width="90" height="26" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2" />
                <text x="125" y="24" font-family="monospace" font-size="9" fill="#92400E" text-anchor="middle">LINE INDEX (r)</text>
                <rect x="170" y="8" width="80" height="26" fill="#DCFCE7" stroke="#16A34A" stroke-width="1.2" />
                <text x="210" y="24" font-family="monospace" font-size="9" fill="#166534" text-anchor="middle">WORD (w)</text>
              </g>
              <g transform="translate(300, 20)">
                <text x="0" y="0" font-family="monospace" font-size="9" font-weight="bold" fill="#081C2C">CACHE DIRECT-MAPPED SLOTS</text>
                <rect x="0" y="8" width="180" height="110" rx="4" fill="#FFFFFF" stroke="#64748B" stroke-width="1.2" />
                <rect x="0" y="8" width="180" height="20" fill="#F1F5F9" />
                <text x="25" y="22" font-family="monospace" font-size="8" font-weight="bold" fill="#334155">Line</text>
                <text x="70" y="22" font-family="monospace" font-size="8" font-weight="bold" fill="#334155">Tag</text>
                <text x="135" y="22" font-family="monospace" font-size="8" font-weight="bold" fill="#334155">Block Data</text>
                <line x1="0" y1="48" x2="180" y2="48" stroke="#E2E8F0" />
                <text x="25" y="42" font-family="monospace" font-size="8" fill="#64748B">000</text>
                <text x="70" y="42" font-family="monospace" font-size="8" fill="#1E40AF">0110</text>
                <text x="135" y="42" font-family="monospace" font-size="8" fill="#059669">Words 0-3</text>
                <line x1="0" y1="68" x2="180" y2="68" stroke="#E2E8F0" />
                <text x="25" y="62" font-family="monospace" font-size="8" fill="#64748B">001</text>
                <text x="70" y="62" font-family="monospace" font-size="8" fill="#1E40AF">1001</text>
                <text x="135" y="62" font-family="monospace" font-size="8" fill="#059669">Words 4-7</text>
                <text x="25" y="90" font-family="monospace" font-size="8" fill="#64748B">111</text>
                <text x="70" y="90" font-family="monospace" font-size="8" fill="#1E40AF">0010</text>
                <text x="135" y="90" font-family="monospace" font-size="8" fill="#059669">Words N</text>
              </g>
              <path d="M 145,54 L 145,90 L 290,90" fill="none" stroke="#D97706" stroke-width="1.5" stroke-dasharray="3 2" />
              <polygon points="298,90 290,86 290,94" fill="#D97706" />
              <text x="210" y="84" font-family="monospace" font-size="8" font-weight="bold" fill="#D97706">i = j mod m</text>
            </svg>
            <figcaption class="mt-1 text-center font-mono text-[11px] text-[#667085]">Figure 4: Direct Cache Mapping Scheme where memory block j maps strictly to cache slot i = j mod m</figcaption>
          </figure>
        </li>
      </ol>
      <div class="or-divider"><span>OR</span></div>
      <ol type="i" class="sub-questions">
        <li>Using suitable examples, explain virtual address mapping using paging in virtual memory. <span class="q-marks-inline">[7.5 Marks]</span></li>
        <li>Discuss the two primary types of memory interleaving (high-order and low-order interleaving). <span class="q-marks-inline">[7.5 Marks]</span></li>
      </ol>
    </div>
  </div>

  <div class="question-item" id="q-4" itemscope itemtype="https://schema.org/Question">
    <div class="q-meta">
      <span class="q-num">Q.4</span>
      <span class="q-marks">[7.5 &times; 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>Explain Programmed I/O (PIO) in detail, including its polling architecture and CPU overhead.</li>
        <li>
          Draw and explain the block diagram for Memory-Mapped I/O versus Isolated I/O.
          <figure class="q-diagram my-3">
            <svg viewBox="0 0 500 160" class="w-full max-w-lg mx-auto rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] shadow-2xs" role="img" aria-label="Memory-Mapped I/O Architecture">
              <rect x="20" y="25" width="100" height="95" rx="6" fill="#FFFFFF" stroke="#081C2C" stroke-width="1.5" />
              <text x="70" y="65" font-family="sans-serif" font-size="11" font-weight="bold" fill="#081C2C" text-anchor="middle">CPU</text>
              <text x="70" y="82" font-family="monospace" font-size="8" fill="#64748B" text-anchor="middle">Single Space</text>
              <line x1="120" y1="45" x2="260" y2="45" stroke="#2563EB" stroke-width="2" />
              <text x="190" y="39" font-family="monospace" font-size="8" font-weight="bold" fill="#2563EB" text-anchor="middle">Shared Address Bus</text>
              <line x1="120" y1="75" x2="260" y2="75" stroke="#059669" stroke-width="2" />
              <text x="190" y="69" font-family="monospace" font-size="8" font-weight="bold" fill="#059669" text-anchor="middle">Shared Data Bus</text>
              <line x1="120" y1="105" x2="260" y2="105" stroke="#D97706" stroke-width="2" />
              <text x="190" y="99" font-family="monospace" font-size="8" font-weight="bold" fill="#D97706" text-anchor="middle">Shared MEMR / MEMW</text>
              <g transform="translate(260, 15)">
                <rect x="0" y="0" width="220" height="60" rx="4" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.2" />
                <text x="110" y="26" font-family="sans-serif" font-size="10" font-weight="bold" fill="#1E40AF" text-anchor="middle">Primary RAM Space</text>
                <text x="110" y="42" font-family="monospace" font-size="8" fill="#3B82F6" text-anchor="middle">0x0000 - 0x7FFF</text>
                <rect x="0" y="68" width="220" height="48" rx="4" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2" />
                <text x="110" y="90" font-family="sans-serif" font-size="10" font-weight="bold" fill="#92400E" text-anchor="middle">I/O Device Ports</text>
                <text x="110" y="104" font-family="monospace" font-size="8" fill="#B45309" text-anchor="middle">0x8000 - 0x80FF</text>
              </g>
            </svg>
            <figcaption class="mt-1 text-center font-mono text-[11px] text-[#667085]">Figure 5: Memory-Mapped I/O Architecture sharing a single address space and read/write instructions</figcaption>
          </figure>
        </li>
      </ol>
      <div class="or-divider"><span>OR</span></div>
      <ol type="i" class="sub-questions">
        <li>What is an interrupt? How many different types of interrupts are there? Discuss the use of interrupts in handling multiple I/O devices efficiently. <span class="q-marks-inline">[7.5 Marks]</span></li>
        <li>Briefly explain the architecture and working cycle of DMA (Direct Memory Access) data transfer. <span class="q-marks-inline">[7.5 Marks]</span></li>
      </ol>
    </div>
  </div>
</div>`;
