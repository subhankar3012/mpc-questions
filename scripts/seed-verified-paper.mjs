import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://wkrdiyrtylwyhuhumcik.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg'
);

const html = `<div class="paper-section">
  <h3 class="section-title">Computer System Architecture (CA-1.3) — Long &amp; Analytical Questions</h3>

  <div class="question-item" id="q-1" itemscope itemtype="https://schema.org/Question">
    <div class="q-meta">
      <span class="q-num">Q.1</span>
      <span class="q-marks">[7.5 × 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>Draw the block diagram of a basic CPU/computer system and explain the role of the Control Unit, ALU, Registers and Bus.</li>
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
      <span class="q-marks">[7.5 × 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>Define instruction format. Draw different types of instruction formats. Draw the instruction cycle and write down the microinstructions in different stages of the instruction cycle.</li>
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
      <span class="q-marks">[7.5 × 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>Explain the memory hierarchy with a suitable diagram illustrating capacity, speed, and cost tradeoffs.</li>
        <li>Define mapping techniques in cache memory. Explain direct mapping techniques in cache memory using a suitable block diagram.</li>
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
      <span class="q-marks">[7.5 × 2 = 15 Marks]</span>
    </div>
    <div class="q-body" itemprop="name">
      <ol type="i" class="sub-questions">
        <li>Explain Programmed I/O (PIO) in detail, including its polling architecture and CPU overhead.</li>
        <li>Draw and explain the block diagram for Memory-Mapped I/O versus Isolated I/O.</li>
      </ol>
      <div class="or-divider"><span>OR</span></div>
      <ol type="i" class="sub-questions">
        <li>What is an interrupt? How many different types of interrupts are there? Discuss the use of interrupts in handling multiple I/O devices efficiently. <span class="q-marks-inline">[7.5 Marks]</span></li>
        <li>Briefly explain the architecture and working cycle of DMA (Direct Memory Access) data transfer. <span class="q-marks-inline">[7.5 Marks]</span></li>
      </ol>
    </div>
  </div>
</div>`;

const questionsJson = [
  {
    q_no: '1',
    section: 'Computer System Architecture',
    marks: '7.5 × 2 = 15',
    question_html: '(i) Draw the block diagram of a basic CPU/computer system and explain the role of the Control Unit, ALU, Registers and Bus.\n(ii) Differentiate between SOP and POS simplification using K-maps.\nOR\n(iii) Explain how addition and subtraction are performed using two\'s complement representation?\n(iv) Explain the 32-bit (single-precision) IEEE floating-point format (sign, exponent, mantissa) representation.',
    has_diagram: true,
    diagram_alt: 'CPU block diagram and K-map simplification',
    topic_tags: ['CPU Architecture', 'ALU', 'K-Maps', "Two's Complement", 'IEEE 754']
  },
  {
    q_no: '2',
    section: 'Instruction Cycle & Control Unit',
    marks: '7.5 × 2 = 15',
    question_html: '(i) Define instruction format. Draw different types of instruction format. Draw the instruction cycle and write down the microinstructions in different stages of instruction cycle.\n(ii) Why addressing mode is required for instructions? Explain different addressing modes and their effective using suitable example.\nOR\n(i) Describe the design and working of micro programmed control unit.\n(ii) Explain the fundamental operations performed by an ALU.',
    has_diagram: true,
    diagram_alt: 'Instruction format and instruction cycle state diagram',
    topic_tags: ['Instruction Cycle', 'Addressing Modes', 'Microprogrammed Control', 'ALU']
  },
  {
    q_no: '3',
    section: 'Memory Organization & Cache',
    marks: '7.5 × 2 = 15',
    question_html: '(i) Explain memory hierarchy with a suitable diagram.\n(ii) Define mapping technique in cache memory. Explain direct mapping techniques in cache memory using suitable diagram.\nOR\n(i) Using suitable example explain virtual address mapping using pages in virtual memory.\n(ii) Discuss the two primary types of memory interleaving.',
    has_diagram: true,
    diagram_alt: 'Memory hierarchy pyramid and cache direct mapping block diagram',
    topic_tags: ['Memory Hierarchy', 'Cache Mapping', 'Virtual Memory', 'Paging', 'Memory Interleaving']
  },
  {
    q_no: '4',
    section: 'Input/Output & DMA',
    marks: '7.5 × 2 = 15',
    question_html: '(i) Explain Programmed I/O (PIO) in detail.\n(ii) Draw and explain the block diagram for Memory-Mapped I/O.\nOR\n(i) What is an interrupt? How many different types of interrupts are there? Discuss the use of interrupts in handling many I/O.\n(ii) Briefly explain the working of DMA data transfer.',
    has_diagram: true,
    diagram_alt: 'Memory-mapped I/O and DMA controller transfer block diagram',
    topic_tags: ['Programmed I/O', 'Memory-Mapped I/O', 'Interrupts', 'DMA']
  }
];

async function update() {
  const { data, error } = await supabase
    .from('question_papers')
    .update({
      extracted_questions_html: html,
      extracted_questions_json: questionsJson,
      ocr_status: 'admin_verified',
      last_verified_at: new Date().toISOString()
    })
    .eq('id', '24ad575c-f725-4c18-95c2-151f16e5d541')
    .select();

  if (error) {
    console.error('Update error:', error);
  } else {
    console.log('Successfully updated paper 24ad575c with verified questions! Rows:', data.length);
  }
}
update();
