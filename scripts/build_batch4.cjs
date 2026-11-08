const fs = require('fs');
const path = require('path');

function makeSection(title, itemsHtml) {
  return `<div class="paper-section">\n  <h3 class="section-title">${title}</h3>\n${itemsHtml}\n</div>`;
}

function makeQ(qNum, marks, bodyHtml, id = `q-${qNum}`) {
  return `  <div class="question-item" id="${id}" itemscope itemtype="https://schema.org/Question">\n` +
    `    <div class="q-meta">\n` +
    `      <span class="q-num">Q.${qNum}</span>\n` +
    `      <span class="q-marks">[${marks}]</span>\n` +
    `    </div>\n` +
    `    <div class="q-body" itemprop="name">\n` +
    `      ${bodyHtml}\n` +
    `    </div>\n` +
    `  </div>`;
}

function makeOr() {
  return `      <div class="or-divider"><span>OR</span></div>`;
}

// 46: MCA 2nd Sem DBMS Mid (b911bf59-4905-4c1f-bdca-7a01a9c7366a)
const p46_q1 = makeQ("1", "1 × 12 = 12 Marks", `
  <p><strong>Answer On question :</strong></p>
  <p class="mt-2"><strong>a)</strong> What is Data ? Define Data models ?</p>
  ${makeOr()}
  <p class="mt-2"><strong>b)</strong> Define DBMS &amp; DBMS Life cycle ?</p>
`);

const p46_q2 = makeQ("2", "4 × 2 = 8 Marks", `
  <p><strong>Answer any two :</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Define Data Independence ?</li>
    <li><strong>b)</strong> Define compounds of DBMS ?</li>
    <li><strong>c)</strong> Define conceptual data models ?</li>
    <li><strong>d)</strong> Define Database system Architecture.</li>
  </ol>
`);

const p46_html = makeSection("Section 1 - Data Concepts & Lifecycle", p46_q1) + "\n" +
  makeSection("Section 2 - Core Definitions & Architecture", p46_q2);

// 47: MCA 2nd Sem TOC Mid (e0ba2557-31b9-406e-8fe9-3de0f76f47be)
const p47_q1 = makeQ("1", "12 × 1 = 12 Marks", `
  <p><strong>Answer any one :</strong></p>
  <p class="mt-2">What is Finite Automata (FA) ? Write down the algorithm to convert an NFA to its equivalent DFA. Convert the following NFA to DFA:</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 460 170" width="100%" height="170" role="img" aria-label="5-state NFA Transition Diagram" class="mx-auto max-w-md">
      <!-- States -->
      <line x1="20" y1="85" x2="50" y2="85" stroke="#2563EB" stroke-width="2"/>
      <circle cx="70" cy="85" r="18" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/><text x="70" y="89" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">q0</text>
      
      <!-- q1 top -->
      <circle cx="180" cy="35" r="18" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/><text x="180" y="39" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">q1</text>
      <!-- q2 middle -->
      <circle cx="180" cy="85" r="18" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/><text x="180" y="89" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">q2</text>
      <!-- q3 bottom -->
      <circle cx="180" cy="135" r="18" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/><text x="180" y="139" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">q3</text>

      <!-- q4 accept double circle -->
      <circle cx="340" cy="85" r="20" fill="#EFF6FF" stroke="#16A34A" stroke-width="2"/>
      <circle cx="340" cy="85" r="16" fill="none" stroke="#16A34A" stroke-width="1.5"/><text x="340" y="89" font-family="monospace" font-weight="bold" fill="#15803D" font-size="11" text-anchor="middle">q4</text>

      <!-- Transitions -->
      <path d="M 85 75 L 165 40" stroke="#64748B" stroke-width="1.5"/><text x="120" y="50" font-family="monospace" fill="#2563EB" font-size="10">a</text>
      <path d="M 88 85 L 162 85" stroke="#64748B" stroke-width="1.5"/><text x="125" y="80" font-family="monospace" fill="#2563EB" font-size="10">a, b</text>
      <path d="M 85 95 L 165 130" stroke="#64748B" stroke-width="1.5"/><text x="120" y="125" font-family="monospace" fill="#2563EB" font-size="10">a, b</text>

      <path d="M 198 40 L 322 75" stroke="#64748B" stroke-width="1.5"/><text x="260" y="52" font-family="monospace" fill="#2563EB" font-size="10">b</text>
      <path d="M 198 85 L 320 85" stroke="#64748B" stroke-width="1.5"/><text x="260" y="80" font-family="monospace" fill="#2563EB" font-size="10">b</text>
      <path d="M 198 130 L 322 95" stroke="#64748B" stroke-width="1.5"/><text x="260" y="122" font-family="monospace" fill="#2563EB" font-size="10">a, b</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">5-state Non-deterministic Finite Automaton (NFA) state transition graph</figcaption>
  </figure>
  ${makeOr()}
  <p class="mt-2">What is NFA and DFA ? Describe about these with suitable examples.</p>
`);

const p47_q2 = makeQ("2", "4 × 2 = 8 Marks", `
  <p><strong>Answer any Two :</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> What is DFA? give an example.</li>
    <li><strong>b)</strong> What is the difference between NFA and DFA.</li>
    <li><strong>c)</strong> Write the formal definition of NFA.</li>
    <li><strong>d)</strong> Write down the formal definition of Regular Expression (RE).</li>
  </ol>
`);

const p47_html = makeSection("Section 1 - Finite Automata & NFA to DFA Conversion", p47_q1) + "\n" +
  makeSection("Section 2 - Automata Theory Fundamentals", p47_q2);

// 48: M.Sc Zool 3rd Sem Research Methodology CC-304 (25a24f1f-3184-4fe1-8c23-dc180f8055ef)
const p48_q1 = makeQ("1", "20 Marks", `
  <p>Describe characteristics of scientific method briefly.</p>
  ${makeOr()}
  <p>Describe the research process briefly, describing every aspects of research process.</p>
`);

const p48_q2 = makeQ("2", "20 Marks", `
  <p>Explain exploratory research design with example describing concept, types &amp; uses.</p>
  ${makeOr()}
  <p>Describe the concept of measurement and its importance in any research design.</p>
`);

const p48_q3 = makeQ("3", "20 Marks", `
  <p>Describe sample &amp; sampling techniques adopted in research process.</p>
  ${makeOr()}
  <p>Explain different data analysis methods adapted in a good research process.</p>
`);

const p48_q4 = makeQ("4", "20 Marks", `
  <p>Give a briefly write up on scientific research paper writting stating about layout of research paper &amp; assocated ethical issues.</p>
  ${makeOr()}
  <p>Describe various toos/techniques for research briefly, specifying different softwares used at different stages of research.</p>
`);

const p48_html = makeSection("Unit 1 - Scientific Method & Research Process", p48_q1) + "\n" +
  makeSection("Unit 2 - Research Design & Measurement", p48_q2) + "\n" +
  makeSection("Unit 3 - Sampling Techniques & Data Analysis", p48_q3) + "\n" +
  makeSection("Unit 4 - Scientific Writing, Ethics & Research Software", p48_q4);

// 49: M.Sc Zool 3rd Sem Biochem Open Elective OEC-305 (05cc5d47-922b-4190-8dd5-e5da649a1080)
const p49_q1 = makeQ("1", "25 Marks", `
  <p><strong>a)</strong> Discuss the general propeties and functions of polysaccharides.</p>
  ${makeOr()}
  <p><strong>b)</strong> Write notes on the following: [2 × 12.5 = 25 Marks]</p>
  <ol class="sub-questions">
    <li>i) Essential falty acids</li>
    <li>ii) Sphingolipids.</li>
  </ol>
`);

const p49_q2 = makeQ("2", "25 Marks", `
  <p><strong>a)</strong> Describe the structure of DNA.</p>
  ${makeOr()}
  <p><strong>b)</strong> Write notes on the following: [2 × 12.5 = 25 Marks]</p>
  <ol class="sub-questions">
    <li>i) Function of nucleodies</li>
    <li>ii) Quaternary structure of protein.</li>
  </ol>
`);

const p49_q3 = makeQ("3", "25 Marks", `
  <p><strong>a)</strong> Discuss the sources, functions and diseaes associated with Vitamin B complex.</p>
  ${makeOr()}
  <p><strong>b)</strong> Write notes on the following: [2 × 12.5 = 25 Marks]</p>
  <ol class="sub-questions">
    <li>i) Biochemical functions of vitamin D.</li>
    <li>ii) Properties of enzymes.</li>
  </ol>
`);

const p49_q4 = makeQ("4", "25 Marks", `
  <p><strong>a)</strong> Discuss the principles and application of UV-visible spectrophotometer.</p>
  ${makeOr()}
  <p><strong>b)</strong> Write notes on the following: [2 × 12.5 = 25 Marks]</p>
  <ol class="sub-questions">
    <li>i) Principle of Light Microscope.</li>
    <li>ii) Applications of chromatography.</li>
  </ol>
`);

const p49_html = makeSection("Unit 1 - Carbohydrates & Lipids", p49_q1) + "\n" +
  makeSection("Unit 2 - Nucleic Acids & Proteins", p49_q2) + "\n" +
  makeSection("Unit 3 - Vitamins & Enzymes", p49_q3) + "\n" +
  makeSection("Unit 4 - Biochemical Instrumentation & Techniques", p49_q4);

// 50: M.Sc Zool 2nd Sem Immunology & Cancer Bio CC-204 (9e070542-b100-4c14-9ad0-01b32fdc8343)
const p50_q1 = makeQ("1", "20 Marks", `
  <p>Describe the structure, types and function of Immunoglobulins.</p>
  ${makeOr()}
  <p><strong>Write notes on: [10 + 10 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Antigen-Antibody interaction.</li>
    <li><strong>b)</strong> Cells and organs of immune system.</li>
  </ol>
`);

const p50_q2 = makeQ("2", "20 Marks", `
  <p>Describe complement system and it's mode of action.</p>
  ${makeOr()}
  <p><strong>Write notes on: [10 + 10 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Antigen procesing and Presentation.</li>
    <li><strong>b)</strong> RIA and ELISA.</li>
  </ol>
`);

const p50_q3 = makeQ("3", "20 Marks", `
  <p>Describe Hypersensitivity in details.</p>
  ${makeOr()}
  <p><strong>Write notes on: [10 + 10 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Monoclonal antibody production and application.</li>
    <li><strong>b)</strong> Cell mediated immune response.</li>
  </ol>
`);

const p50_q4 = makeQ("4", "20 Marks", `
  <p>Describe the role of carcinogens and DNA repair in cancer.</p>
  ${makeOr()}
  <p><strong>Write notes on: [10 + 10 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Structure, function and mechanism of P<sup>53</sup> Tumor repressor protein.</li>
    <li><strong>b)</strong> Describe about viral and cellular oncogenes.</li>
  </ol>
`);

const p50_html = makeSection("Unit 1 - Immunoglobulins & Immune System", p50_q1) + "\n" +
  makeSection("Unit 2 - Complement System & Immunodiagnostics", p50_q2) + "\n" +
  makeSection("Unit 3 - Hypersensitivity & Monoclonal Antibodies", p50_q3) + "\n" +
  makeSection("Unit 4 - Cancer Biology, Oncogenes & Tumor Suppressors", p50_q4);

// 51: M.Sc Zool 3rd Sem Molecular Biology CC-302 (1eb206c8-295c-40fc-bb0d-e35c86463ae8)
const p51_q1 = makeQ("1", "20 Marks", `
  <p>Write notes on DNA Replication in Prokaryotes.</p>
  ${makeOr()}
  <p>Explain DNA synthesis by reverse transcription DNA repair.</p>
`);

const p51_q2 = makeQ("2", "20 Marks", `
  <p>Describe the processing of tRNA and rRNA Eukaryotic transcription and regulation.</p>
  ${makeOr()}
  <p>Discuss various modifications in RNA.</p>
`);

const p51_q3 = makeQ("3", "20 Marks", `
  <p>State and explain the differences and similarities between prokaryotic and eukaryotic translation.</p>
  ${makeOr()}
  <p><strong>Write notes on : [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Diseases caused due to translation error</li>
    <li><strong>b)</strong> G Protein coupled receptors.</li>
  </ol>
`);

const p51_q4 = makeQ("4", "20 Marks", `
  <p>Describe the scopes of genetic engineering and express your understandings on selection and screenings of clones.</p>
  ${makeOr()}
  <p>Discuss about various ways of cloning and cloning into different vectors.</p>
`);

const p51_html = makeSection("Unit 1 - DNA Replication & Repair Mechanisms", p51_q1) + "\n" +
  makeSection("Unit 2 - Transcription & RNA Processing", p51_q2) + "\n" +
  makeSection("Unit 3 - Translation & Signal Transduction", p51_q3) + "\n" +
  makeSection("Unit 4 - Recombinant DNA & Genetic Engineering", p51_q4);

// 52: MCA 1st Sem Discrete Mathematics CA-1.1 2024 (d6186ae3-617d-4c2b-99f4-d56b78d07875)
const p52_q1 = makeQ("1", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Prove that the following argument is valid: "All dogs are Canivo rows", "Some animal are dogs". [10]</p>
  <p class="mt-2"><strong>b)</strong> By using method of induction proof the the sequence: [10]</p>
  <div class="katex-display my-2 text-center">$$1^3 + 2^3 + 3^3 + \\dots + n^3 = \\frac{n^2(n+1)^2}{4}$$</div>
  ${makeOr()}
  <p><strong>a)</strong> Prove that $(p \\rightarrow (q \\rightarrow R)) \\rightarrow ((p \\rightarrow q)(p \\rightarrow R))$ is tautologer by truth table method and laws of logic. [10]</p>
  <p class="mt-2"><strong>b)</strong> Find the Eigen values and Eigen vectors: [10]</p>
  <div class="katex-display my-2 text-center">$$A = \\begin{bmatrix} -5 & 2 \\\\ -7 & 4 \\end{bmatrix}$$</div>
`);

const p52_q2 = makeQ("2", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Define the following terms. Give one suitable example freach: (i) Hamiltonian circuit (ii) Euler circuit (iii) Euler path (iv) Bipartite graph. [10]</p>
  <p class="mt-2"><strong>b)</strong> State and proof Euler's theorem in plane graph. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> Define binary tree. Write it's properties and explain each properting with suitable example. [10]</p>
  <p class="mt-2"><strong>b)</strong> From the graph, construct minimal spanning tree and its cost: [10]</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 380 140" width="100%" height="140" role="img" aria-label="Weighted Graph for MST" class="mx-auto max-w-sm">
      <circle cx="60" cy="50" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="60" y="54" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">A</text>
      <circle cx="170" cy="50" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="170" y="54" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">B</text>
      <circle cx="60" cy="110" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="60" y="114" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">C</text>
      <circle cx="170" cy="110" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="170" y="114" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">D</text>
      <circle cx="260" cy="80" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="260" y="84" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">E</text>

      <line x1="74" y1="50" x2="156" y2="50" stroke="#64748B" stroke-width="1.5"/><text x="115" y="44" font-family="monospace" fill="#2563EB" font-size="10">2</text>
      <line x1="60" y1="64" x2="60" y2="96" stroke="#64748B" stroke-width="1.5"/><text x="50" y="82" font-family="monospace" fill="#2563EB" font-size="10">1</text>
      <line x1="74" y1="110" x2="156" y2="110" stroke="#64748B" stroke-width="1.5"/><text x="115" y="125" font-family="monospace" fill="#2563EB" font-size="10">2</text>
      <line x1="70" y1="58" x2="160" y2="102" stroke="#64748B" stroke-width="1.5"/><text x="110" y="75" font-family="monospace" fill="#2563EB" font-size="10">3</text>
      <line x1="170" y1="64" x2="170" y2="96" stroke="#64748B" stroke-width="1.5"/><text x="178" y="82" font-family="monospace" fill="#2563EB" font-size="10">1</text>
      <line x1="184" y1="54" x2="246" y2="76" stroke="#64748B" stroke-width="1.5"/><text x="220" y="60" font-family="monospace" fill="#2563EB" font-size="10">4</text>
      <line x1="184" y1="106" x2="246" y2="84" stroke="#64748B" stroke-width="1.5"/><text x="220" y="105" font-family="monospace" fill="#2563EB" font-size="10">2</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">5-vertex weighted undirected graph for Minimal Spanning Tree (MST)</figcaption>
  </figure>
`);

const p52_q3 = makeQ("3", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Define subgroup normal subgroup, Quotient group, left and right cosets with an example for each. [10]</p>
  <p class="mt-2"><strong>b)</strong> If 'G' is a group then prove that $(a^{-1})^{-1} = a$. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> Prove that $G = \\{0, 1, 2, 3, 4\\}$ is an abelian group of order 5 w.r.t addition modulo 5. [10]</p>
  <p class="mt-2"><strong>b)</strong> State and prove Lagrange's theorem on cosets. [10]</p>
`);

const p52_q4 = makeQ("4", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> (i) Find CNF of $((p \\rightarrow q) \\land \\sim q) \\rightarrow \\sim p$. (ii) Find DNF of $(Q \\rightarrow P) \\land (\\sim p \\land q)$. [10]</p>
  <p class="mt-2"><strong>b)</strong> Compare distributive and complemented lattices with suitable examples. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> Write the various properties of lattices. [10]</p>
  <p class="mt-2"><strong>b)</strong> Write the various axioms of Boolean algebra w.r.t. addition and multiplication. [10]</p>
`);

const p52_html = makeSection("Unit 1 - Logic, Induction & Matrix Eigenvalues", p52_q1) + "\n" +
  makeSection("Unit 2 - Graph Theory, Trees & Spanning Trees", p52_q2) + "\n" +
  makeSection("Unit 3 - Abstract Algebra, Groups & Cosets", p52_q3) + "\n" +
  makeSection("Unit 4 - Lattices & Boolean Algebra", p52_q4);

// 53: M.Sc Zool 2nd Sem Physiology CC-201 2024 (56449189-a2f7-4b68-9f9e-7f4c3fda8c6c)
const p53_q1 = makeQ("1", "20 Marks", `
  <p>Give an account on composition of blood and its function.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two :- [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Pulmonary ventilation</li>
    <li><strong>b)</strong> Acid-base balance</li>
    <li><strong>c)</strong> Structure of heart</li>
  </ol>
`);

const p53_q2 = makeQ("2", "20 Marks", `
  <p>Describe mechanism of urine formation briefly.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two :- [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Contractile proteins</li>
    <li><strong>b)</strong> Structure of neuron</li>
    <li><strong>c)</strong> Neuromuscular junction.</li>
  </ol>
`);

const p53_q3 = makeQ("3", "20 Marks", `
  <p>Describe mechanism of hormone action briefly.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two :- [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Thyroid gland</li>
    <li><strong>b)</strong> Pancreas</li>
    <li><strong>c)</strong> Hypothalamus.</li>
  </ol>
`);

const p53_q4 = makeQ("4", "20 Marks", `
  <p>Describe evolution of kidney in vertebrates.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two :- [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Types of Uteri</li>
    <li><strong>b)</strong> Jaw suspensorium</li>
    <li><strong>c)</strong> Accessory respiratory organs.</li>
  </ol>
`);

const p53_html = makeSection("Unit 1 - Hematology, Respiration & Heart", p53_q1) + "\n" +
  makeSection("Unit 2 - Excretion & Muscle/Nerve Physiology", p53_q2) + "\n" +
  makeSection("Unit 3 - Endocrinology & Hormonal Action", p53_q3) + "\n" +
  makeSection("Unit 4 - Comparative Vertebrate Anatomy", p53_q4);

// 54: M.Sc Zool 2nd Sem Bioinstrumentation CC-202 2024 (4cb07123-c9cd-4876-ab95-cdfc131327a8)
const p54_q1 = makeQ("1", "20 Marks", `
  <p>Explain Electron Microscopy in details.</p>
  ${makeOr()}
  <p>What is centrifugation ? Describe the principle and application of differential and density gradient centrifugation.</p>
`);

const p54_q2 = makeQ("2", "20 Marks", `
  <p>Describe Arithmetic Mean, Median and Mode with examples.</p>
  ${makeOr()}
  <p>Write detailed notes on Skewness and Kurtosis.</p>
`);

const p54_q3 = makeQ("3", "20 Marks", `
  <p>Differentiate between parametric and non-parametric test.</p>
  ${makeOr()}
  <p>Distinguish between one way and two way ANOVA test.</p>
`);

const p54_q4 = makeQ("4", "20 Marks", `
  <p>What is the Phylogenetic Tree ? How phylogenetic tress are constructed ? Discuss the steps for preparing the phylogenetic Tree. Elaborate the types and importance of Phylogenetic Trees.</p>
  ${makeOr()}
  <p>Discuss the basic ideas of MEGA.</p>
`);

const p54_html = makeSection("Unit 1 - Microscopy & Centrifugation", p54_q1) + "\n" +
  makeSection("Unit 2 - Biostatistics & Central Tendency", p54_q2) + "\n" +
  makeSection("Unit 3 - Statistical Testing & Hypothesis Tests", p54_q3) + "\n" +
  makeSection("Unit 4 - Bioinformatics & Phylogenetic Trees", p54_q4);

// 55: M.Sc Zool 2nd Sem Chronobiology CC-203 2024 (b48bf632-3cfe-4e2d-afe0-93e4a5b0c2e2)
const p55_q1 = makeQ("1", "20 Marks", `
  <p>Give an account on biological clock and its significance.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two : [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Jet lag</li>
    <li><strong>b)</strong> Scope of chronobiology</li>
    <li><strong>c)</strong> Photoreception</li>
  </ol>
`);

const p55_q2 = makeQ("2", "20 Marks", `
  <p>Describe mechanism of succession in an aquatic water body.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two : [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Energy flow in an ecosystem</li>
    <li><strong>b)</strong> Green house effect</li>
    <li><strong>c)</strong> Ecotone and edge effect.</li>
  </ol>
`);

const p55_q3 = makeQ("3", "20 Marks", `
  <p>Describe different stages in primate evolution including Homo sapiens.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two : [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Geological time scale</li>
    <li><strong>b)</strong> Evidences of evolution</li>
    <li><strong>c)</strong> Types of fossils &amp; their significance.</li>
  </ol>
`);

const p55_q4 = makeQ("4", "20 Marks", `
  <p>Explain Hardy-Weinberg equilibrium specifying its principle, derivation condition and application.</p>
  ${makeOr()}
  <p><strong>Write short notes on any two : [10 × 2 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Molecular clock</li>
    <li><strong>b)</strong> Isolation</li>
    <li><strong>c)</strong> Inbreeding and assortative mating.</li>
  </ol>
`);

const p55_html = makeSection("Unit 1 - Chronobiology & Biological Clocks", p55_q1) + "\n" +
  makeSection("Unit 2 - Ecology, Succession & Ecosystem Dynamics", p55_q2) + "\n" +
  makeSection("Unit 3 - Organic Evolution & Primate Phylogeny", p55_q3) + "\n" +
  makeSection("Unit 4 - Population Genetics & Speciation", p55_q4);

// 56: M.Sc Zool 3rd Sem Developmental Bio CC-301 2024 (a890eea1-112d-406e-b958-87a2139b2a7c)
const p56_q1 = makeQ("1", "20 Marks", `
  <p>Define and discuss the meaning, types and significance of eggs and cleavage.</p>
  ${makeOr()}
  <p>Describe the molecular mechanism of Gametogenesis.</p>
`);

const p56_q2 = makeQ("2", "20 Marks", `
  <p>Make a comparative study of Gastrulation in Amphioxus, Frog and Chick.</p>
  ${makeOr()}
  <p><strong>Write notes on :</strong></p>
  <ol class="sub-questions">
    <li>i) Molecular mechanism of Amphibian axis formation</li>
    <li>ii) In vitro fertilization and embryo transfer.</li>
  </ol>
`);

const p56_q3 = makeQ("3", "20 Marks", `
  <p>What are embryonic stem cells and stem cells niche ? Give their role in development.</p>
  ${makeOr()}
  <p><strong>Write notes on :</strong></p>
  <ol class="sub-questions">
    <li>i) Teratogenesis</li>
    <li>b) Genetic Errors of Human Development.</li>
  </ol>
`);

const p56_q4 = makeQ("4", "20 Marks", `
  <p><strong>Write notes on : [10 + 10 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li>i) Cell Characterization and cell viability</li>
    <li>ii) Primary culture and its maintenance.</li>
  </ol>
  ${makeOr()}
  <p><strong>Write notes on : [10 + 10 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li>i) Suspension culture and cryopreservation.</li>
    <li>ii) Role of Serum in Cell Culture.</li>
  </ol>
`);

const p56_html = makeSection("Unit 1 - Gametogenesis, Eggs & Cleavage", p56_q1) + "\n" +
  makeSection("Unit 2 - Gastrulation & Morphogenesis", p56_q2) + "\n" +
  makeSection("Unit 3 - Stem Cells & Developmental Genetics", p56_q3) + "\n" +
  makeSection("Unit 4 - Cell Culture & Cryopreservation", p56_q4);

// 57: MCA 1st Sem Operating System CA-1.5 2024 (fc60ad4b-7d75-4610-8f4d-7bd8075d32ac)
const p57_q1 = makeQ("1", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Define system call. Examine various types of system call. [10]</p>
  <p class="mt-2"><strong>b)</strong> What are the various services provided by operating system towards user. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> Using CPU scheduling algorithm, calculate waiting time (WT) and turn around time (TAT) for each process (FCFS, RR, Priority): [20]</p>
  <table class="my-3 text-left">
    <thead>
      <tr>
        <th class="p-2 border border-[#D9DEE5]">Process</th>
        <th class="p-2 border border-[#D9DEE5]">CPU time in ms (Burst)</th>
        <th class="p-2 border border-[#D9DEE5]">Priority</th>
      </tr>
    </thead>
    <tbody>
      <tr><td class="p-2 border border-[#D9DEE5]">P<sub>1</sub></td><td class="p-2 border border-[#D9DEE5]">40</td><td class="p-2 border border-[#D9DEE5]">3</td></tr>
      <tr><td class="p-2 border border-[#D9DEE5]">P<sub>2</sub></td><td class="p-2 border border-[#D9DEE5]">30</td><td class="p-2 border border-[#D9DEE5]">2</td></tr>
      <tr><td class="p-2 border border-[#D9DEE5]">P<sub>3</sub></td><td class="p-2 border border-[#D9DEE5]">15</td><td class="p-2 border border-[#D9DEE5]">4</td></tr>
      <tr><td class="p-2 border border-[#D9DEE5]">P<sub>4</sub></td><td class="p-2 border border-[#D9DEE5]">20</td><td class="p-2 border border-[#D9DEE5]">1</td></tr>
    </tbody>
  </table>
  <p class="text-[12px] font-mono text-[#64748B]">(Time slice = 10ms)</p>
`);

const p57_q2 = makeQ("2", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Compare binary and counting semaphore. [10]</p>
  <p class="mt-2"><strong>b)</strong> How critical section problem can be solved in O.S. [10]</p>
  ${makeOr()}
  <p><strong>Notes on : [10 + 10 = 20 Marks]</strong></p>
  <ol class="sub-questions">
    <li>i) Monitors</li>
    <li>ii) Dining-philosophers problem.</li>
  </ol>
`);

const p57_q3 = makeQ("3", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Define deadlock, write the necessary condition of deadlock. [10]</p>
  <p class="mt-2"><strong>b)</strong> Write Deadlock prevention mechanism. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> Compare RAG and WFG with example w.r.t. O.S. [10]</p>
  <p class="mt-2"><strong>b)</strong> Explain briefly safe and unsafe state and also explain Banker's algorithm for deadlock avoidance. [10]</p>
`);

const p57_q4 = makeQ("4", "20 Marks", `
  <p><strong>a)</strong> Describe briefly contiguous and non-contiguous memory allocation with examples. [20]</p>
  ${makeOr()}
  <p><strong>a)</strong> Compare paging with segmentation. [10]</p>
  <p class="mt-2"><strong>b)</strong> Discuss the advantages of virtual memory. [10]</p>
`);

const p57_html = makeSection("Unit 1 - OS Services & CPU Scheduling", p57_q1) + "\n" +
  makeSection("Unit 2 - Process Synchronization & Semaphores", p57_q2) + "\n" +
  makeSection("Unit 3 - Deadlocks & Banker's Algorithm", p57_q3) + "\n" +
  makeSection("Unit 4 - Memory Management & Virtual Memory", p57_q4);

// 58: MCA 1st Sem Computer System Architecture CA-1.3 2024 (13645438-8b7d-4964-9eb7-1eeeca1cf716)
const p58_q1 = makeQ("1", "20 Marks", `
  <p>Describe briefly various functional units of a computer system with a neat labeled diagram. [20]</p>
  ${makeOr()}
  <p><strong>a)</strong> Construct the logic circuit using NAND and NOR gates from the Boolean functions: [10 + 10 = 20 Marks]</p>
  <ol class="sub-questions">
    <li>(i) $F(A,B,C) = A + B'C$</li>
    <li>(ii) $F(A,B,C) = AB' + C$</li>
  </ol>
  <p class="mt-2"><strong>b)</strong> Construct 5-variable K-maps and why NOR and NAND gates are known as universal gates ?</p>
`);

const p58_q2 = makeQ("2", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Compare hardwired controlled unit with microprogrammed control unit. [10]</p>
  <p class="mt-2"><strong>b)</strong> What do you mean by data path ? Explain with a suitable example and diagram. [10]</p>
  ${makeOr()}
  <p><strong>c)</strong> Define addressing mode. Explain briefly direct, indirect, register direct addressing mode with examples.</p>
  <p class="mt-2"><strong>d)</strong> Explain briefly instruction sequencing and instruction format.</p>
`);

const p58_q3 = makeQ("3", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Short notes on: (i) Flash drives (ii) Secondary storage [10]</p>
  <p class="mt-2"><strong>b)</strong> Explain RAM, ROM, PROM, EPROM, EEPROM with their features and functions. [10]</p>
  ${makeOr()}
  <p><strong>c)</strong> Explain briefly the advantages of virtual memory.</p>
  <p class="mt-2"><strong>d)</strong> What do you mean by interleaving and associative memory ?</p>
`);

const p58_q4 = makeQ("4", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Compare memory-mapped I/O with interrupt-driven I/O.</p>
  <p class="mt-2"><strong>b)</strong> Compare synchronous and asynchronous data transfer methods. [10 + 10 = 20 Marks]</p>
  ${makeOr()}
  <p><strong>c)</strong> Write the working principle of DMA.</p>
  <p class="mt-2"><strong>d)</strong> Short notes on: (i) I/O Accessing (ii) Accessing I/O devices (iii) Programmed I/O.</p>
`);

const p58_html = makeSection("Unit 1 - Computer Units & Logic Design", p58_q1) + "\n" +
  makeSection("Unit 2 - Control Unit & Addressing Modes", p58_q2) + "\n" +
  makeSection("Unit 3 - Memory Hierarchy & Organization", p58_q3) + "\n" +
  makeSection("Unit 4 - Input-Output Organization & DMA", p58_q4);

// 59: MCA 1st Sem Programming in C CA-1.2 2024 (109a0c89-0d60-4211-866f-d37de8734fed)
const p59_q1 = makeQ("1", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Define operators in C. Explain comma operator and conditional operator with suitable examples. [10]</p>
  <p class="mt-2"><strong>b)</strong> Write a program in C to check whether a number is even or odd. [10]</p>
  ${makeOr()}
  <p><strong>c)</strong> Write the syntax of if, if-else, else-if, do-while and while, for, nested for.</p>
  <p class="mt-2"><strong>d)</strong> Write a program in C to find the factorial of a number. [10 + 10 = 20 Marks]</p>
`);

const p59_q2 = makeQ("2", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Define array. Compare single dimensional and multi-dimensional array. How an array can be declared and initialized ? [10]</p>
  <p class="mt-2"><strong>b)</strong> Define null pointer, wild pointer, dangling pointer with their syntax. [10]</p>
  ${makeOr()}
  <p><strong>c)</strong> Compare call by value and call by reference with suitable example.</p>
  <p class="mt-2"><strong>d)</strong> Compare array and pointer and what do you mean by pointer arithmetic. [10 + 10 = 20 Marks]</p>
`);

const p59_q3 = makeQ("3", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Define recursion function. Using recursion, find the GCD of two numbers. [10]</p>
  <p class="mt-2"><strong>b)</strong> Explain briefly different types of user defined functions. [10]</p>
  ${makeOr()}
  <p><strong>c)</strong> Compare auto and static with suitable C program.</p>
  <p class="mt-2"><strong>d)</strong> Define actual argument, formal argument, local variable and global variable with examples. [10 + 10 = 20 Marks]</p>
`);

const p59_q4 = makeQ("4", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Compare structure and union and write its syntax for declaring both of them. [10]</p>
  <p class="mt-2"><strong>b)</strong> WAP in C to display student details using structure. [10]</p>
  ${makeOr()}
  <p><strong>c)</strong> How to open and close a file? Explain with examples.</p>
  <p class="mt-2"><strong>d)</strong> What do you mean by array to structure and pointer to structure?. [10 + 10 = 20 Marks]</p>
`);

const p59_html = makeSection("Unit 1 - C Operators, Conditionals & Loops", p59_q1) + "\n" +
  makeSection("Unit 2 - Arrays, Pointers & Memory", p59_q2) + "\n" +
  makeSection("Unit 3 - Functions, Recursion & Storage Classes", p59_q3) + "\n" +
  makeSection("Unit 4 - Structures, Unions & Files", p59_q4);

// 60: MCA 1st Sem Data Structure CA-1.4 2024 (3cae2611-11fd-40eb-a103-f7669106c826)
const p60_q1 = makeQ("1", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Compare single, double and circular link list with examples and proper representation. [10]</p>
  <p class="mt-2"><strong>b)</strong> Write an algorithm to insert an node at begin of a single link lists. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> Write an algorithm or C-function for binary search. [10]</p>
  <p class="mt-2"><strong>b)</strong> Define the terms ADT, Time complexity, linear and non-linear data structure with proper examples. [10]</p>
`);

const p60_q2 = makeQ("2", "20 Marks", `
  <p><strong>a)</strong> Compare stack and Queue with their various applications and operations. [20]</p>
  ${makeOr()}
  <p><strong>a)</strong> Convert infix to prefix notation: $A / B + C * D - E / F$. [10]</p>
  <p class="mt-2"><strong>b)</strong> Evaluate the expression using stack: $10 / 2 + 3 * 5 - 6$. [10]</p>
`);

const p60_q3 = makeQ("3", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> Find the orders (In-order, Pre-order, Post-order) of a Binary tree: [10]</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 320 160" width="100%" height="160" role="img" aria-label="Binary Tree for Traversal Orders" class="mx-auto max-w-xs">
      <circle cx="160" cy="30" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="160" y="34" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">A</text>
      
      <line x1="150" y1="40" x2="110" y2="70" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="100" cy="80" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="100" y="84" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">B</text>

      <line x1="170" y1="40" x2="210" y2="70" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="220" cy="80" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="220" y="84" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">C</text>

      <line x1="90" y1="90" x2="60" y2="120" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="50" cy="130" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="50" y="134" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">D</text>

      <line x1="110" y1="90" x2="140" y2="120" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="150" cy="130" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="150" y="134" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">E</text>

      <line x1="230" y1="90" x2="260" y2="120" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="270" cy="130" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="270" y="134" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">F</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">Binary Tree with root A and child nodes B, C, D, E, F</figcaption>
  </figure>
  <p class="mt-2"><strong>b)</strong> Construct Binary search tree from the given data set: 10, 9, 6, 15, 20, 3, 8, 7, 5. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> Define graph ? How graph can be represented ? [10]</p>
  <p class="mt-2"><strong>b)</strong> Compare BFS and DFS with suitable examples. [10]</p>
`);

const p60_q4 = makeQ("4", "10 + 10 = 20 Marks", `
  <p><strong>a)</strong> What is the pre-condition for searching an element from list in binary search write the step by step method to search an element from the list: 10, 20, 30, 6, 15, 25, 7, 40 (key = 25). [10]</p>
  <p class="mt-2"><strong>b)</strong> Write an algorithm for bubble sort. [10]</p>
  ${makeOr()}
  <p><strong>a)</strong> What do you mean by hashing function and Discuss different types of hashing. [10]</p>
  <p class="mt-2"><strong>b)</strong> Using step by step method sort the sequence using quick sort: 8, 5, 3, 6, 2, 18, 9. [10]</p>
`);

const p60_html = makeSection("Unit 1 - Linked Lists & Searching Algorithms", p60_q1) + "\n" +
  makeSection("Unit 2 - Stacks, Queues & Expression Evaluation", p60_q2) + "\n" +
  makeSection("Unit 3 - Trees, BST & Graph Traversals", p60_q3) + "\n" +
  makeSection("Unit 4 - Sorting Algorithms & Hashing", p60_q4);

const batch4 = [
  { id: "b911bf59-4905-4c1f-bdca-7a01a9c7366a", title: "MCA 2nd Sem DBMS Mid (CA-202 2025)", html: p46_html, questions: [{ q_no: "1-2", marks: "20", question_html: "MCA DBMS 2025 Mid Full Paper" }] },
  { id: "e0ba2557-31b9-406e-8fe9-3de0f76f47be", title: "MCA 2nd Sem TOC Mid (CA-2.1 2025)", html: p47_html, questions: [{ q_no: "1-2", marks: "20", question_html: "MCA TOC 2025 Mid Full Paper" }] },
  { id: "25a24f1f-3184-4fe1-8c23-dc180f8055ef", title: "M.Sc Zool 3rd Sem Research Methodology (CC-304 2024)", html: p48_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Research Methodology 2024 Regular Full Paper" }] },
  { id: "05cc5d47-922b-4190-8dd5-e5da649a1080", title: "M.Sc Zool 3rd Sem Biochem Open Elective (OEC-305 2024)", html: p49_html, questions: [{ q_no: "1-4", marks: "100", question_html: "Zool Biochem Open Elective 2024 Regular Full Paper" }] },
  { id: "9e070542-b100-4c14-9ad0-01b32fdc8343", title: "M.Sc Zool 2nd Sem Immunology & Cancer Bio (CC-204 2024)", html: p50_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Immunology 2024 Regular Full Paper" }] },
  { id: "1eb206c8-295c-40fc-bb0d-e35c86463ae8", title: "M.Sc Zool 3rd Sem Molecular Biology (CC-302 2024)", html: p51_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Molecular Biology 2024 Regular Full Paper" }] },
  { id: "d6186ae3-617d-4c2b-99f4-d56b78d07875", title: "MCA 1st Sem Discrete Mathematics (CA-1.1 2024)", html: p52_html, questions: [{ q_no: "1-4", marks: "80", question_html: "MCA Discrete Mathematics 2024 Regular Full Paper" }] },
  { id: "56449189-a2f7-4b68-9f9e-7f4c3fda8c6c", title: "M.Sc Zool 2nd Sem Physiology (CC-201 2024)", html: p53_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Physiology 2024 Regular Full Paper" }] },
  { id: "4cb07123-c9cd-4876-ab95-cdfc131327a8", title: "M.Sc Zool 2nd Sem Bioinstrumentation (CC-202 2024)", html: p54_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Bioinstrumentation 2024 Regular Full Paper" }] },
  { id: "b48bf632-3cfe-4e2d-afe0-93e4a5b0c2e2", title: "M.Sc Zool 2nd Sem Chronobiology (CC-203 2024)", html: p55_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Chronobiology 2024 Regular Full Paper" }] },
  { id: "a890eea1-112d-406e-b958-87a2139b2a7c", title: "M.Sc Zool 3rd Sem Developmental Bio (CC-301 2024)", html: p56_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Developmental Biology 2024 Regular Full Paper" }] },
  { id: "fc60ad4b-7d75-4610-8f4d-7bd8075d32ac", title: "MCA 1st Sem Operating System (CA-1.5 2024)", html: p57_html, questions: [{ q_no: "1-4", marks: "80", question_html: "MCA Operating System 2024 Regular Full Paper" }] },
  { id: "13645438-8b7d-4964-9eb7-1eeeca1cf716", title: "MCA 1st Sem CSA (CA-1.3 2024)", html: p58_html, questions: [{ q_no: "1-4", marks: "80", question_html: "MCA CSA 2024 Regular Full Paper" }] },
  { id: "109a0c89-0d60-4211-866f-d37de8734fed", title: "MCA 1st Sem Programming in C (CA-1.2 2024)", html: p59_html, questions: [{ q_no: "1-4", marks: "80", question_html: "MCA Programming in C 2024 Regular Full Paper" }] },
  { id: "3cae2611-11fd-40eb-a103-f7669106c826", title: "MCA 1st Sem Data Structure (CA-1.4 2024)", html: p60_html, questions: [{ q_no: "1-4", marks: "80", question_html: "MCA Data Structure 2024 Regular Full Paper" }] }
];

// Write individual SQL file for each paper in batch4
const outDir = path.join(__dirname, 'batch4_sql');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

batch4.forEach((p, idx) => {
  const jsonStr = JSON.stringify(p.questions);
  const sql = `-- Paper: ${p.title} (${p.id})
UPDATE question_papers
SET
  extracted_questions_html = $BODY$${p.html}$BODY$,
  extracted_questions_json = $BODY$${jsonStr}$BODY$::jsonb,
  ocr_status = 'admin_verified',
  last_verified_at = NOW()
WHERE id = '${p.id}';
`;
  fs.writeFileSync(path.join(outDir, `paper_${46 + idx}.sql`), sql, 'utf8');
});

console.log('Batch 4 SQL written:', batch4.length, 'individual paper files created in scripts/batch4_sql/');
