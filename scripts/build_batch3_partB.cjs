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

// 38: M.SC ZOOL 4th Sem Entomology DEC-402B (c89df97a-775a-41f3-8363-50a0e4cbcfea)
const p38_q1 = makeQ("1", "20 Marks", `
  <p><strong>(a)</strong> Discuss about the social organization in honey bees (<em>Apis mellifera</em> / <em>Apis cerana indica</em>). Detail caste differentiation (Queen, Drone, Worker), division of labor based on age polyethism, and dance language communication (round and waggle dances).</p>
  ${makeOr()}
  <p><strong>(b)</strong> Give an account on bee economy &amp; entrepreneurship in commercial apiculture. Describe apiary site selection, honey extraction, and economic value of bee by-products: beeswax, royal jelly, propolis, bee pollen, and bee venom.</p>
`);

const p38_q2 = makeQ("2", "20 Marks", `
  <p><strong>(a)</strong> Discuss about the composite fish culture (polyculture). Explain ecological niche compatibility and feeding habits of Indian Major Carps (Catla catla, Labeo rohita, Cirrhinus mrigala) and Exotic Carps (Hypophthalmichthys molitrix, Ctenopharyngodon idella, Cyprinus carpio), along with pre-stocking and post-stocking pond management.</p>
  ${makeOr()}
  <p><strong>(b)</strong> Describe the physico-chemical properties of soil critical for aquaculture pond productivity and agriculture: soil texture, soil pH, organic carbon content, nitrogen-phosphorus balance, and cation exchange capacity (CEC).</p>
`);

const p38_q3 = makeQ("3", "20 Marks", `
  <p><strong>(a)</strong> Discuss about the rearing of silk worms (<em>Bombyx mori</em>) and add notes on its reeling method. Detail egg incubation, feeding of instars, bed cleaning, mounting, cocoon harvesting, and modern silk reeling technologies (stifling, cooking, deflossing, reeling, and rereeling).</p>
  ${makeOr()}
  <p><strong>(b)</strong> Give an account on disease of silkworms and their control: Pebrine (microsporidian protozoan <em>Nosema bombycis</em>), Flacherie (bacterial/viral), Grasserie (NPV), and Muscardine (fungal <em>Beauveria bassiana</em>), detailing symptoms, epidemiology, and preventive management.</p>
`);

const p38_q4 = makeQ("4", "20 Marks", `
  <p><strong>(a)</strong> Discuss the methods of vermicomposting and add notes on its application: pit method, heap/windrow method, and bin reactor systems. Detail bed preparation, substrate moisture, temperature control, and agricultural application of vermicompost and vermiwash as organic biofertilizers.</p>
  ${makeOr()}
  <p><strong>(b)</strong> Describe the ecological role and economic importance of earthworms (epigeic species such as <em>Eisenia foetida</em> and <em>Eudrilus eugeniae</em>) in soil aeration, nutrient cycling, humification, and sustainable soil health management.</p>
`);

const p38_html = makeSection("Unit 1 - Apiculture & Social Insects", p38_q1) + "\n" +
  makeSection("Unit 2 - Aquaculture & Soil Ecology", p38_q2) + "\n" +
  makeSection("Unit 3 - Sericulture & Silkworm Pathology", p38_q3) + "\n" +
  makeSection("Unit 4 - Vermiculture & Agro-Ecological Management", p38_q4);

// 39: MCA 1st Sem Discrete Mathematics CA-1.1 (1f037785-3e86-42e0-8be1-15d5ad2a36bc)
const p39_q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> Construct the truth table for the following statement:</p>
  <div class="katex-display my-2 text-center">$$\\sim(p \\lor (q \\land r)) \\leftrightarrow ((p \\land q) \\land (p \\lor r))$$</div>
  <p class="mt-2"><strong>(ii)</strong> Construct the principal disjunctive normal form of:</p>
  <div class="katex-display my-2 text-center">$$p \\rightarrow ((p \\rightarrow q) \\land \\sim(\\sim q \\lor \\sim p))$$</div>
  ${makeOr()}
  <p><strong>(i)</strong> Find the eigenvalues and eigenvector for the following matrix:</p>
  <div class="katex-display my-2 text-center">$$A = \\begin{bmatrix} 1 & 2 \\\\ 5 & 4 \\end{bmatrix}$$</div>
  <p class="mt-2"><strong>(ii)</strong> Solve the system of linear equations using matrices:</p>
  <div class="katex-display my-2 text-center">$$\\begin{aligned} x - y + z &= 8 \\\\ 2x + 2y - z &= -2 \\\\ 3x - 2y - 9z &= 9 \\end{aligned}$$</div>
`);

const p39_q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> Define a connected graph. Which of the given graphs are connected?</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 460 140" width="100%" height="140" role="img" aria-label="Connected and Disconnected Graphs Diagram" class="mx-auto max-w-md">
      <polygon points="60,20 100,90 20,90" fill="none" stroke="#2563EB" stroke-width="2"/>
      <polygon points="60,105 100,35 20,35" fill="none" stroke="#2563EB" stroke-width="2"/>
      <circle cx="60" cy="20" r="4" fill="#081C2C"/><circle cx="100" cy="90" r="4" fill="#081C2C"/>
      <circle cx="20" cy="90" r="4" fill="#081C2C"/><circle cx="60" cy="105" r="4" fill="#081C2C"/>
      <circle cx="100" cy="35" r="4" fill="#081C2C"/><circle cx="20" cy="35" r="4" fill="#081C2C"/>
      <text x="60" y="130" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Graph 1</text>

      <rect x="180" y="45" width="50" height="50" fill="none" stroke="#2563EB" stroke-width="2"/>
      <polygon points="230,45 270,70 230,95" fill="none" stroke="#2563EB" stroke-width="2"/>
      <circle cx="180" cy="45" r="4" fill="#081C2C"/><circle cx="230" cy="45" r="4" fill="#081C2C"/>
      <circle cx="180" cy="95" r="4" fill="#081C2C"/><circle cx="230" cy="95" r="4" fill="#081C2C"/>
      <circle cx="270" cy="70" r="4" fill="#081C2C"/>
      <text x="225" y="130" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Graph 2</text>

      <polygon points="340,30 380,30 360,65" fill="none" stroke="#2563EB" stroke-width="2"/>
      <polygon points="360,65 340,100 380,100" fill="none" stroke="#2563EB" stroke-width="2"/>
      <line x1="340" y1="100" x2="340" y2="120" stroke="#2563EB" stroke-width="2"/>
      <line x1="380" y1="100" x2="380" y2="120" stroke="#2563EB" stroke-width="2"/>
      <circle cx="340" cy="30" r="4" fill="#081C2C"/><circle cx="380" cy="30" r="4" fill="#081C2C"/>
      <circle cx="360" cy="65" r="4" fill="#081C2C"/><circle cx="340" cy="100" r="4" fill="#081C2C"/>
      <circle cx="380" cy="100" r="4" fill="#081C2C"/><circle cx="340" cy="120" r="4" fill="#081C2C"/>
      <circle cx="380" cy="120" r="4" fill="#081C2C"/>
      <text x="360" y="135" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Graph 3</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">Connected graph identification topologies</figcaption>
  </figure>
  <p class="mt-2"><strong>(ii)</strong> Explain Euler circuit and Euler graph. Determine whether the given graph G has an Euler circuit or Euler path.</p>
  ${makeOr()}
  <p><strong>(i)</strong> Define tree ? For a given tree explain the following: (i) Root node (ii) Degree (iii) Sibling (iv) Depth of a tree (v) Ancestor.</p>
  <p class="mt-2"><strong>(ii)</strong> What do you mean by minimum spanning tree of a weighted graph ? Using the Kruskal's algorithm, find the a minimum spanning tree of the weighted graph given in following figure.</p>
`);

const p39_q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> Show that group homomorphism preserves identify, inverse and subgroup.</p>
  <p class="mt-2"><strong>(ii)</strong> Prove that the every subgroup of a cyclic group is cyclic.</p>
  ${makeOr()}
  <p><strong>(i)</strong> State and prove Lagrange's theorem.</p>
  <p class="mt-2"><strong>(ii)</strong> If $(G, *)$ is a group, prove that $(a * b)^{-1} = b^{-1} * a^{-1}$ for all $a, b \\in G$.</p>
`);

const p39_q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> Prove that a chain is a modular lattice.</p>
  <p class="mt-2"><strong>(ii)</strong> Let $L$ be a distributive lattice and $a, b, c \\in L$. If $a \\land b = a \\land c$ and $a \\lor b = a \\lor c$, show that $b = c$.</p>
  ${makeOr()}
  <p><strong>(i)</strong> State and prove De Morgan's laws in any Boolean Algebra.</p>
  <p class="mt-2"><strong>(ii)</strong> Convert $(A \\lor B) \\land (C \\lor D)$ to DNF and convert $(A \\lor B) \\Leftrightarrow (C \\land D)$ into CNF.</p>
`);

const p39_html = makeSection("Unit 1 - Propositional Logic & Matrices", p39_q1) + "\n" +
  makeSection("Unit 2 - Graphs & Trees", p39_q2) + "\n" +
  makeSection("Unit 3 - Group Theory & Cyclic Groups", p39_q3) + "\n" +
  makeSection("Unit 4 - Lattices & Boolean Algebra", p39_q4);

// 40: MCA 1st Sem Data Structures CA-1.4 (be8b0d4f-32f8-472a-a89a-5e4f2fab8e2a)
const p40_q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> What do you mean by Array ? Write a Program to merge two sorted arrays to a single sorted array.</p>
  <p class="mt-2"><strong>(ii)</strong> Differentiate between static and dynamic memory allocation. Explain the use of <code>malloc()</code>, <code>calloc()</code>, and <code>realloc()</code> functions with example.</p>
  ${makeOr()}
  <p><strong>(i)</strong> Explain the different types of linked lists (singly, doubly, circular) with diagrams.</p>
  <p class="mt-2"><strong>(ii)</strong> Write an algorithm to insert a node at the beginning of linear linked list ?</p>
`);

const p40_q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> What is a stack ? Why is it known as a Last-In, First-Out (LIFO) structure ? Write algorithms for PUSH and POP operations.</p>
  <p class="mt-2"><strong>(ii)</strong> Convert the following infix expression to prefix notation:</p>
  <div class="katex-display my-2 text-center">$$E: (A + B * C * (M * N^P + T) - G + H)$$</div>
  ${makeOr()}
  <p><strong>(i)</strong> What is a queue ? Why is it known as a First-In, First-Out (FIFO) structure ? Write an algorithm to insert and delete elements from a simple queue.</p>
  <p class="mt-2"><strong>(ii)</strong> What is circular queue ? Write the insertion and deletion procedure in a circular queue.</p>
`);

const p40_q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> What is Tree ? Describe the terminologies used in tree.</p>
  <p class="mt-2"><strong>(ii)</strong> Describe the algorithm used to perform single and double rotation on AVL tree.</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 460 150" width="100%" height="150" role="img" aria-label="AVL Tree Single Right and Left Rotation Diagram" class="mx-auto max-w-md">
      <circle cx="80" cy="30" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="80" y="34" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Z</text>
      <line x1="70" y1="42" x2="50" y2="70" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="45" cy="80" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="45" y="84" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Y</text>
      <line x1="35" y1="92" x2="20" y2="120" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="20" cy="130" r="12" fill="#DBEAFE" stroke="#1D4ED8" stroke-width="1.5"/><text x="20" y="134" font-family="monospace" font-weight="bold" fill="#1E40AF" font-size="10" text-anchor="middle">X</text>

      <path d="M 120 75 L 170 75" stroke="#2563EB" stroke-width="2"/>
      <text x="145" y="68" font-family="monospace" font-weight="bold" fill="#2563EB" font-size="10" text-anchor="middle">Right (LL)</text>

      <circle cx="220" cy="40" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="220" y="44" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Y</text>
      <line x1="210" y1="52" x2="190" y2="80" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="185" cy="90" r="12" fill="#DBEAFE" stroke="#1D4ED8" stroke-width="1.5"/><text x="185" y="94" font-family="monospace" font-weight="bold" fill="#1E40AF" font-size="10" text-anchor="middle">X</text>
      <line x1="230" y1="52" x2="250" y2="80" stroke="#64748B" stroke-width="1.5"/>
      <circle cx="255" cy="90" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="255" y="94" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Z</text>

      <text x="360" y="60" font-family="monospace" fill="#081C2C" font-size="11">Balance Factor:</text>
      <text x="360" y="80" font-family="monospace" fill="#2563EB" font-size="11">BF = h(Left) - h(Right)</text>
      <text x="360" y="100" font-family="sans-serif" fill="#64748B" font-size="10">Valid BF in {-1, 0, +1}</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">AVL tree balance factor restoration via right rotation</figcaption>
  </figure>
  ${makeOr()}
  <p><strong>(i)</strong> Explain the various representation of graph with example in detail ?</p>
  <p class="mt-2"><strong>(ii)</strong> Explain the different between depth-first and breath-first traversing techniques at a graph.</p>
`);

const p40_q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> Write an algorithm to find the desired element in an array using binary search.</p>
  <p class="mt-2"><strong>(ii)</strong> Write an algorithm for bubble sort and find out its time complexity.</p>
  ${makeOr()}
  <p><strong>(i)</strong> Write the merge sort algorithm.</p>
  <p class="mt-2"><strong>(ii)</strong> Compare and contrast Separate Chaining with Linear Probing.</p>
`);

const p40_html = makeSection("Unit 1 - Arrays & Memory Allocation", p40_q1) + "\n" +
  makeSection("Unit 2 - Stacks & Queues", p40_q2) + "\n" +
  makeSection("Unit 3 - Trees & Graphs", p40_q3) + "\n" +
  makeSection("Unit 4 - Searching, Sorting & Hashing", p40_q4);

// 41: MCA 2nd Sem DBMS CA-2.2 (5d6b6b7e-3680-42df-aee7-409bcb1fe0df)
const p41_q1 = makeQ("1", "15 Marks", `
  <p>Explain the different types of data models in DBMS with suitable examples.</p>
  ${makeOr()}
  <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
  <p class="mt-2"><strong>(a)</strong> Write short notes on ER Model and its components.</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 440 130" width="100%" height="130" role="img" aria-label="ER Model Components Diagram" class="mx-auto max-w-md">
      <rect x="20" y="45" width="85" height="40" rx="4" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
      <text x="62" y="69" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">STUDENT</text>

      <line x1="105" y1="65" x2="160" y2="65" stroke="#64748B" stroke-width="1.5"/>
      
      <polygon points="195,45 235,65 195,85 155,65" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5"/>
      <text x="195" y="69" font-family="monospace" font-weight="bold" fill="#B45309" font-size="10" text-anchor="middle">ENROLLS</text>

      <line x1="235" y1="65" x2="290" y2="65" stroke="#64748B" stroke-width="1.5"/>

      <rect x="290" y="45" width="85" height="40" rx="4" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
      <text x="332" y="69" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">COURSE</text>

      <ellipse cx="62" cy="18" rx="35" ry="14" fill="#F1F5F9" stroke="#64748B" stroke-width="1"/>
      <text x="62" y="22" font-family="monospace" fill="#081C2C" font-size="9" text-anchor="middle"><u>RollNo</u></text>
      <line x1="62" y1="32" x2="62" y2="45" stroke="#64748B" stroke-width="1"/>

      <ellipse cx="332" cy="18" rx="35" ry="14" fill="#F1F5F9" stroke="#64748B" stroke-width="1"/>
      <text x="332" y="22" font-family="monospace" fill="#081C2C" font-size="9" text-anchor="middle">CourseID</text>
      <line x1="332" y1="32" x2="332" y2="45" stroke="#64748B" stroke-width="1"/>

      <text x="135" y="60" font-family="monospace" fill="#2563EB" font-size="10">M</text>
      <text x="260" y="60" font-family="monospace" fill="#2563EB" font-size="10">N</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">Entity-Relationship model with entities, relationship diamond, and attributes</figcaption>
  </figure>
  <p class="mt-2"><strong>(b)</strong> What is Data Independence ? Explain its types with examples.</p>
`);

const p41_q2 = makeQ("2", "15 Marks", `
  <p>What is Relational Algebra ? Explain its operations with suitable examples.</p>
  ${makeOr()}
  <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
  <p class="mt-2"><strong>(a)</strong> Explain the difference between Relational Algebra and Relational Calculus.</p>
  <p class="mt-2"><strong>(b)</strong> Write a short note on Query Optimization Techniques.</p>
`);

const p41_q3 = makeQ("3", "15 Marks", `
  <p>Explain Transaction Processing and properties of Transactions with an example.</p>
  ${makeOr()}
  <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
  <p class="mt-2"><strong>(a)</strong> What is Normalization ? Explain 1NF, 2NF and 3NF with examples.</p>
  <p class="mt-2"><strong>(b)</strong> Explain Concurrency Control and the purpose of Locking.</p>
`);

const p41_q4 = makeQ("4", "15 Marks", `
  <p>Write a detailed note on SQL commands : DDL, DML and DCL with examples.</p>
  ${makeOr()}
  <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
  <p class="mt-2"><strong>(a)</strong> What is a Distributed Database ? Explain its architecture.</p>
  <p class="mt-2"><strong>(b)</strong> Explain different data types used in SQL with examples.</p>
`);

const p41_html = makeSection("Unit 1 - Data Models & ER Architecture", p41_q1) + "\n" +
  makeSection("Unit 2 - Relational Algebra & Query Optimization", p41_q2) + "\n" +
  makeSection("Unit 3 - Transactions, Normalization & Concurrency", p41_q3) + "\n" +
  makeSection("Unit 4 - SQL Commands & Distributed Databases", p41_q4);

// 42: MCA 1st Sem Programming in C CA-1.2 (697a3fe1-b101-49ab-a193-a6de695ab0f3)
const p42_q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> Define keyword and identifier in C. What is data type ? Explain about different data type with examples.</p>
  <p class="mt-2"><strong>(ii)</strong> Explain different types of operators used in C with suitable examples.</p>
  ${makeOr()}
  <p><strong>(i)</strong> What are the looping statements in C. Explain with suitable examples ?</p>
  <p class="mt-2"><strong>(ii)</strong> Explain with example various types of if else statement in C.</p>
`);

const p42_q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> What do you mean by Array ? Write a program in C to add two 3 dimensional matrices.</p>
  <p class="mt-2"><strong>(ii)</strong> What is pointer ? What are the different type of pointer ? Write a program to swap two numbers using pointer concept.</p>
  ${makeOr()}
  <p><strong>(i)</strong> Explain array of pointer and pointer to array with an example from each.</p>
  <p class="mt-2"><strong>(ii)</strong> Explain about different string manipulation functions with examples.</p>
`);

const p42_q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> With example explain the functions declaration, function definition and a functions call in C.</p>
  <p class="mt-2"><strong>(ii)</strong> How arguments are passing through function calls ? Explain call by value and call by reference with examples.</p>
  ${makeOr()}
  <p><strong>(i)</strong> What do you mean by recursive functions ? Find out the factorial of a no using Recursive function ?</p>
  <p class="mt-2"><strong>(ii)</strong> Specify the different storage classes used in C.</p>
`);

const p42_q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
  <p><strong>(i)</strong> Differentiate between Structure and Union with suitable example.</p>
  <p class="mt-2"><strong>(ii)</strong> What is Array of Structure in C ? How you initialize Array of Structure explain ?</p>
  ${makeOr()}
  <p><strong>(i)</strong> Explain about different file operations than can be performed on files.</p>
  <p class="mt-2"><strong>(ii)</strong> Write a program to read a file and display its contents along with line numbers before each line.</p>
`);

const p42_html = makeSection("Unit 1 - Fundamentals of C, Operators & Control Flow", p42_q1) + "\n" +
  makeSection("Unit 2 - Arrays, Pointers & Strings", p42_q2) + "\n" +
  makeSection("Unit 3 - Functions, Recursion & Storage Classes", p42_q3) + "\n" +
  makeSection("Unit 4 - Structures, Unions & File Handling", p42_q4);

// 43: MCA 2nd Sem Numerical Methods Mid (e1b1d356-f969-411a-b589-18c79072d5ca)
const p43_q1 = makeQ("1", "1 × 12 = 12 Marks", `
  <p><strong>Answer any one :</strong></p>
  <p class="mt-2"><strong>a)</strong> Find the unique polynomial of degree 2 or less, such that $f(0)=1$, $f(1)=3$, $f(3)=55$ using the Lagrange's interpolation.</p>
  ${makeOr()}
  <p class="mt-2"><strong>b)</strong> Define various types of error and solve: suppose $x\' = 0.5000 \\times 10^2$ is approximated by $x = 0.5100 \\times 10^2$. Find the absolute error, the relative error and the percentage error.</p>
`);

const p43_q2 = makeQ("2", "2 × 4 = 8 Marks", `
  <p><strong>Answer any TWO :</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Convert the following octals to their hexadecimal equivalent:
      <ol type="i" class="mt-1 pl-4">
        <li>$(32.15)_8$</li>
        <li>$(102.63)_8$</li>
      </ol>
    </li>
    <li><strong>b)</strong> Convert the following decimals to their binary equivalent:
      <ol type="i" class="mt-1 pl-4">
        <li>$(45.625)_{10}$</li>
        <li>$(25.7)_{10}$</li>
      </ol>
    </li>
    <li><strong>c)</strong> Round off the following numbers to three significance figures:
      <ol type="i" class="mt-1 pl-4">
        <li>$59.247$</li>
        <li>$0.80763$</li>
        <li>$1.257$</li>
        <li>$93529$</li>
      </ol>
    </li>
    <li><strong>d)</strong> Find the interpolating polynomial of degree or less such that $f(0)=3$, $f(1)=21$ using the Lagrange interpolation.</li>
  </ol>
`);

const p43_html = makeSection("Section-A - Long Problem", p43_q1) + "\n" +
  makeSection("Section-B - Short Numerical Problems", p43_q2);

// 44: MCA 2nd Sem DAA Mid (b66c6966-5d7f-4746-899b-d4026bfd0f50)
const p44_q1 = makeQ("1", "1 × 12 = 12 Marks", `
  <p>What is Asymptotic notation? Describe different types of it ($O, \\Omega, \\Theta, o, \\omega$).</p>
  ${makeOr()}
  <p>Explain divide and conquer principle with a suitable example.</p>
`);

const p44_q2 = makeQ("2", "2 × 4 = 8 Marks", `
  <p><strong>Write short note on any two :</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> Recurrence relation</li>
    <li><strong>b)</strong> Priority queue</li>
    <li><strong>c)</strong> Quick sort</li>
    <li><strong>d)</strong> Disjoint set</li>
  </ol>
`);

const p44_html = makeSection("Section 1 - Core Algorithm Design", p44_q1) + "\n" +
  makeSection("Section 2 - Short Notes", p44_q2);

// 45: MCA 2nd Sem Computer Networks Mid (bcf2b2fc-bc02-491b-a63c-0610833bd52a)
const p45_q1 = makeQ("1", "1 × 12 = 12 Marks", `
  <p><strong>Answer any One :</strong></p>
  <p class="mt-2"><strong>a)</strong> Give a brief description of OSI model.</p>
  ${makeOr()}
  <p class="mt-2"><strong>b)</strong> What is topology ? Describe various types of topologies.</p>
`);

const p45_q2 = makeQ("2", "2 × 4 = 8 Marks", `
  <p><strong>Answer any two :</strong></p>
  <ol class="sub-questions">
    <li><strong>a)</strong> What is the difference between point-to-point and multipoint line configuration ?</li>
    <li><strong>b)</strong> What is protocol ? What are the elements of a protocol ?</li>
    <li><strong>c)</strong> Describe about all transmission modes.</li>
    <li><strong>d)</strong> What is a network ? Describe different types of networks.</li>
  </ol>
`);

const p45_html = makeSection("Section 1 - Reference Models & Topologies", p45_q1) + "\n" +
  makeSection("Section 2 - Network Fundamentals & Communication Modes", p45_q2);

const papersB = [
  { id: "c89df97a-775a-41f3-8363-50a0e4cbcfea", title: "M.Sc Zool 4th Sem Entomology DEC-402B (2025)", html: p38_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Entomology 2025 Regular Full Paper" }] },
  { id: "1f037785-3e86-42e0-8be1-15d5ad2a36bc", title: "MCA 1st Sem Discrete Mathematics CA-1.1 (2025)", html: p39_html, questions: [{ q_no: "1-4", marks: "60", question_html: "MCA Discrete Mathematics 2025 Regular Full Paper" }] },
  { id: "be8b0d4f-32f8-472a-a89a-5e4f2fab8e2a", title: "MCA 1st Sem Data Structures CA-1.4 (2025)", html: p40_html, questions: [{ q_no: "1-4", marks: "60", question_html: "MCA Data Structures 2025 Regular Full Paper" }] },
  { id: "5d6b6b7e-3680-42df-aee7-409bcb1fe0df", title: "MCA 2nd Sem DBMS CA-2.2 (2025)", html: p41_html, questions: [{ q_no: "1-4", marks: "60", question_html: "MCA DBMS 2025 Regular Full Paper" }] },
  { id: "697a3fe1-b101-49ab-a193-a6de695ab0f3", title: "MCA 1st Sem Programming in C CA-1.2 (2025)", html: p42_html, questions: [{ q_no: "1-4", marks: "60", question_html: "MCA Programming in C 2025 Regular Full Paper" }] },
  { id: "e1b1d356-f969-411a-b589-18c79072d5ca", title: "MCA 2nd Sem Numerical Methods Mid CA-2.5 (2025)", html: p43_html, questions: [{ q_no: "1-2", marks: "20", question_html: "MCA Numerical Methods 2025 Mid Full Paper" }] },
  { id: "b66c6966-5d7f-4746-899b-d4026bfd0f50", title: "MCA 2nd Sem DAA Mid CA-2.4 (2025)", html: p44_html, questions: [{ q_no: "1-2", marks: "20", question_html: "MCA DAA 2025 Mid Full Paper" }] },
  { id: "bcf2b2fc-bc02-491b-a63c-0610833bd52a", title: "MCA 2nd Sem Computer Networks Mid CA-2.3 (2025)", html: p45_html, questions: [{ q_no: "1-2", marks: "20", question_html: "MCA CN 2025 Mid Full Paper" }] }
];

function generateSql(papers) {
  return papers.map(p => {
    const jsonStr = JSON.stringify(p.questions);
    return `-- Paper: ${p.title} (${p.id})
UPDATE question_papers
SET
  extracted_questions_html = $BODY$${p.html}$BODY$,
  extracted_questions_json = $BODY$${jsonStr}$BODY$::jsonb,
  ocr_status = 'admin_verified',
  last_verified_at = NOW()
WHERE id = '${p.id}';
`;
  }).join('\n\n');
}

fs.writeFileSync(path.join(__dirname, 'batch3_partB.sql'), generateSql(papersB), 'utf8');
console.log('Batch 3 Part B SQL written:', papersB.length, 'papers');
