const fs = require('fs');
const path = require('path');

// Helper to wrap section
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

// Read part A data
const partA = JSON.parse(fs.readFileSync(path.join(__dirname, 'batch3_partA_data.json'), 'utf8'));

// Build part B
const partB = [
  // 38: M.SC ZOOL 4th Sem Entomology DEC-402B (c89df97a-775a-41f3-8363-50a0e4cbcfea)
  {
    id: "c89df97a-775a-41f3-8363-50a0e4cbcfea",
    title: "M.Sc Zoology 4th Semester Entomology and Applied Zoology (DEC-402B 2025)",
    questions: [
      { q_no: "1(a)", marks: "20", question_html: "Discuss social organization, caste differentiation, and division of labor in honey bees.", has_diagram: false },
      { q_no: "1(b)", marks: "20", question_html: "Give an account of bee economy, products of apiculture, and entrepreneurship opportunities.", has_diagram: false },
      { q_no: "2(a)", marks: "20", question_html: "Discuss composite fish culture: species combination, pond management, and harvesting.", has_diagram: false },
      { q_no: "2(b)", marks: "20", question_html: "Describe physico-chemical properties of soil suitable for aquaculture and agricultural pest management.", has_diagram: false },
      { q_no: "3(a)", marks: "20", question_html: "Discuss rearing of silkworms (Bombyx mori) and silk reeling methods in sericulture.", has_diagram: false },
      { q_no: "3(b)", marks: "20", question_html: "Give an account of common diseases of silkworms (Pebrine, Flacherie, Grasserie, Muscardine) and control.", has_diagram: false },
      { q_no: "4(a)", marks: "20", question_html: "Discuss methods of vermicomposting, pit design, and organic agricultural applications.", has_diagram: false },
      { q_no: "4(b)", marks: "20", question_html: "Describe ecological role and economic importance of earthworms (Eisenia foetida) in soil fertility.", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "20 Marks", `
        <p><strong>(a)</strong> Discuss social organization in honey bees (<em>Apis mellifera</em> / <em>Apis cerana indica</em>). Detail caste differentiation (Queen, Drone, Worker), division of labor based on age polyethism, and dance language communication (round and waggle dances).</p>
        ${makeOr()}
        <p><strong>(b)</strong> Give a comprehensive account of bee economy and entrepreneurship in commercial apiculture. Describe apiary site selection, honey extraction, and economic value of bee by-products: beeswax, royal jelly, propolis, bee pollen, and bee venom.</p>
      `);

      const q2 = makeQ("2", "20 Marks", `
        <p><strong>(a)</strong> Discuss composite fish culture (polyculture). Explain ecological niche compatibility and feeding habits of Indian Major Carps (Catla catla, Labeo rohita, Cirrhinus mrigala) and Exotic Carps (Hypophthalmichthys molitrix, Ctenopharyngodon idella, Cyprinus carpio), along with pre-stocking and post-stocking pond management.</p>
        ${makeOr()}
        <p><strong>(b)</strong> Describe the physico-chemical properties of soil critical for aquaculture pond productivity and agriculture: soil texture, soil pH, organic carbon content, nitrogen-phosphorus balance, and cation exchange capacity (CEC).</p>
      `);

      const q3 = makeQ("3", "20 Marks", `
        <p><strong>(a)</strong> Discuss the rearing of mulberry silkworm (<em>Bombyx mori</em>). Detail egg incubation, feeding of instars, bed cleaning, mounting, cocoon harvesting, and modern silk reeling technologies (stifling, cooking, deflossing, reeling, and rereeling).</p>
        ${makeOr()}
        <p><strong>(b)</strong> Give an account of infectious diseases affecting silkworms: Pebrine (microsporidian protozoan <em>Nosema bombycis</em>), Flacherie (bacterial/viral), Grasserie (NPV), and Muscardine (fungal <em>Beauveria bassiana</em>), detailing symptoms, epidemiology, and preventive management.</p>
      `);

      const q4 = makeQ("4", "20 Marks", `
        <p><strong>(a)</strong> Discuss the methods of vermicomposting: pit method, heap/windrow method, and bin reactor systems. Detail bed preparation, substrate moisture, temperature control, and agricultural application of vermicompost and vermiwash as organic biofertilizers.</p>
        ${makeOr()}
        <p><strong>(b)</strong> Describe the ecological role and economic importance of earthworms (epigeic species such as <em>Eisenia foetida</em> and <em>Eudrilus eugeniae</em>) in soil aeration, nutrient cycling, humification, and sustainable soil health management.</p>
      `);

      return makeSection("Unit 1 - Apiculture & Social Insects", q1) + "\n" +
             makeSection("Unit 2 - Aquaculture & Soil Ecology", q2) + "\n" +
             makeSection("Unit 3 - Sericulture & Silkworm Pathology", q3) + "\n" +
             makeSection("Unit 4 - Vermiculture & Agro-Ecological Management", q4);
    }
  },

  // 39: MCA 1st Sem Discrete Mathematics CA-1.1 (1f037785-3e86-42e0-8be1-15d5ad2a36bc)
  {
    id: "1f037785-3e86-42e0-8be1-15d5ad2a36bc",
    title: "MCA 1st Semester Discrete Mathematics (CA-1.1 2025)",
    questions: [
      { q_no: "1(i)", marks: "7.5", question_html: "Construct truth table for ~ (p ∨ (q ∧ r)) ↔ ((p ∧ q) ∧ (p ∨ r)).", has_diagram: false },
      { q_no: "1(ii)", marks: "7.5", question_html: "Construct principal disjunctive normal form (PDNF) of p → ((p → q) ∧ ~ (~ q ∨ ~ p)).", has_diagram: false },
      { q_no: "2(i)", marks: "7.5", question_html: "Define connected graph. Determine connectedness for given graph structures.", has_diagram: true },
      { q_no: "2(ii)", marks: "7.5", question_html: "Explain Euler circuit and Euler graph. Determine if graph G has Euler circuit or path.", has_diagram: true },
      { q_no: "3(i)", marks: "7.5", question_html: "Show group homomorphism preserves identity, inverse, and subgroup.", has_diagram: false },
      { q_no: "3(ii)", marks: "7.5", question_html: "Prove every subgroup of a cyclic group is cyclic.", has_diagram: false },
      { q_no: "4(i)", marks: "7.5", question_html: "Prove a chain is a modular lattice.", has_diagram: false },
      { q_no: "4(ii)", marks: "7.5", question_html: "In distributive lattice L, if a ∧ b = a ∧ c and a ∨ b = a ∨ c, show b = c.", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> Construct the truth table for the following compound statement and determine whether it is a tautology, contradiction, or contingency:</p>
        <div class="katex-display my-2 text-center">$$\\sim(p \\lor (q \\land r)) \\leftrightarrow ((p \\land q) \\land (p \\lor r))$$</div>
        <p class="mt-2"><strong>(ii)</strong> Construct the Principal Disjunctive Normal Form (PDNF / Minterm Canonical Form) of:</p>
        <div class="katex-display my-2 text-center">$$p \\rightarrow ((p \\rightarrow q) \\land \\sim(\\sim q \\lor \\sim p))$$</div>
        ${makeOr()}
        <p><strong>(i)</strong> Find the eigenvalues and corresponding eigenvectors for the matrix:</p>
        <div class="katex-display my-2 text-center">$$A = \\begin{bmatrix} 1 & 2 \\\\ 5 & 4 \\end{bmatrix}$$</div>
        <p class="mt-2"><strong>(ii)</strong> Solve the following system of linear equations using matrix inversion or Cramer's rule:</p>
        <div class="katex-display my-2 text-center">$$\\begin{aligned} x - y + z &= 8 \\\\ 2x + 2y - z &= -2 \\\\ 3x - 2y - 9z &= 9 \\end{aligned}$$</div>
      `);

      const q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> Define a connected graph. Which of the following given graphs $G_1, G_2, G_3$ are connected?</p>
        <figure class="q-diagram my-3 text-center">
          <svg viewBox="0 0 460 140" width="100%" height="140" role="img" aria-label="Connected and Disconnected Graphs Diagram" class="mx-auto max-w-md">
            <!-- Graph 1: Star/Hexagram connected -->
            <polygon points="60,20 100,90 20,90" fill="none" stroke="#2563EB" stroke-width="2"/>
            <polygon points="60,105 100,35 20,35" fill="none" stroke="#2563EB" stroke-width="2"/>
            <circle cx="60" cy="20" r="4" fill="#081C2C"/><circle cx="100" cy="90" r="4" fill="#081C2C"/>
            <circle cx="20" cy="90" r="4" fill="#081C2C"/><circle cx="60" cy="105" r="4" fill="#081C2C"/>
            <circle cx="100" cy="35" r="4" fill="#081C2C"/><circle cx="20" cy="35" r="4" fill="#081C2C"/>
            <text x="60" y="130" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Graph (a)</text>

            <!-- Graph 2: Square and Triangle sharing edge -->
            <rect x="180" y="45" width="50" height="50" fill="none" stroke="#2563EB" stroke-width="2"/>
            <polygon points="230,45 270,70 230,95" fill="none" stroke="#2563EB" stroke-width="2"/>
            <circle cx="180" cy="45" r="4" fill="#081C2C"/><circle cx="230" cy="45" r="4" fill="#081C2C"/>
            <circle cx="180" cy="95" r="4" fill="#081C2C"/><circle cx="230" cy="95" r="4" fill="#081C2C"/>
            <circle cx="270" cy="70" r="4" fill="#081C2C"/>
            <text x="225" y="130" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Graph (b)</text>

            <!-- Graph 3: Bowtie with hanging tails -->
            <polygon points="340,30 380,30 360,65" fill="none" stroke="#2563EB" stroke-width="2"/>
            <polygon points="360,65 340,100 380,100" fill="none" stroke="#2563EB" stroke-width="2"/>
            <line x1="340" y1="100" x2="340" y2="120" stroke="#2563EB" stroke-width="2"/>
            <line x1="380" y1="100" x2="380" y2="120" stroke="#2563EB" stroke-width="2"/>
            <circle cx="340" cy="30" r="4" fill="#081C2C"/><circle cx="380" cy="30" r="4" fill="#081C2C"/>
            <circle cx="360" cy="65" r="4" fill="#081C2C"/><circle cx="340" cy="100" r="4" fill="#081C2C"/>
            <circle cx="380" cy="100" r="4" fill="#081C2C"/><circle cx="340" cy="120" r="4" fill="#081C2C"/>
            <circle cx="380" cy="120" r="4" fill="#081C2C"/>
            <text x="360" y="135" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Graph (c)</text>
          </svg>
          <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">Connected graph identification topologies</figcaption>
        </figure>
        <p class="mt-2"><strong>(ii)</strong> Explain Euler circuit and Euler path. Determine whether the given graph $G$ has an Euler circuit or an Euler path, giving degrees of each vertex.</p>
        ${makeOr()}
        <p><strong>(i)</strong> Define tree. For a given hierarchical tree with root $A$, explain: (i) Root node, (ii) Degree of node, (iii) Sibling, (iv) Depth/Height of tree, (v) Ancestor.</p>
        <p class="mt-2"><strong>(ii)</strong> What do you mean by Minimum Spanning Tree (MST) of a weighted graph? Using Kruskal's algorithm, find the minimum spanning tree of the weighted graph with vertices $A, B, C, P, Q, R$ and edge weights: $(A,B)=10, (B,C)=10, (A,Q)=11, (B,Q)=8, (B,R)=9, (A,P)=12, (P,R)=7, (Q,R)=7$. Calculate the total minimal weight.</p>
      `);

      const q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> Show that group homomorphism $f: (G, *) \\rightarrow (G', \\cdot)$ preserves the identity element, inverse elements, and subgroups, i.e.:</p>
        <div class="katex-display my-2 text-center">$$f(e) = e', \\quad f(a^{-1}) = [f(a)]^{-1}$$</div>
        <p class="mt-2"><strong>(ii)</strong> Prove that every subgroup of a cyclic group is cyclic.</p>
        ${makeOr()}
        <p><strong>(i)</strong> State and prove Lagrange's theorem for finite groups: The order of every subgroup of a finite group divides the order of the group.</p>
        <p class="mt-2"><strong>(ii)</strong> If $(G, *)$ is a group, prove that for all $a, b \\in G$:</p>
        <div class="katex-display my-2 text-center">$$(a * b)^{-1} = b^{-1} * a^{-1}$$</div>
      `);

      const q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> Prove that every chain (totally ordered set) is a modular lattice.</p>
        <p class="mt-2"><strong>(ii)</strong> Let $(L, \\land, \\lor)$ be a distributive lattice and $a, b, c \\in L$. If $a \\land b = a \\land c$ and $a \\lor b = a \\lor c$, prove that $b = c$.</p>
        ${makeOr()}
        <p><strong>(i)</strong> State and prove De Morgan's laws in any Boolean Algebra $(B, +, \\cdot, ', 0, 1)$:</p>
        <div class="katex-display my-2 text-center">$$(x + y)' = x' \\cdot y', \\quad (x \\cdot y)' = x' + y'$$</div>
        <p class="mt-2"><strong>(ii)</strong> Convert $(A \\lor B) \\land (C \\lor D)$ into Disjunctive Normal Form (DNF), and convert $(A \\lor B) \\Leftrightarrow (C \\land D)$ into Conjunctive Normal Form (CNF).</p>
      `);

      return makeSection("Unit 1 - Propositional Logic & Matrix Algebra", q1) + "\n" +
             makeSection("Unit 2 - Graph Theory & Spanning Trees", q2) + "\n" +
             makeSection("Unit 3 - Group Theory & Abstract Algebra", q3) + "\n" +
             makeSection("Unit 4 - Lattices & Boolean Algebra", q4);
    }
  },

  // 40: MCA 1st Sem Data Structures CA-1.4 (be8b0d4f-32f8-472a-a89a-5e4f2fab8e2a)
  {
    id: "be8b0d4f-32f8-472a-a89a-5e4f2fab8e2a",
    title: "MCA 1st Semester Data Structures (CA-1.4 2025)",
    questions: [
      { q_no: "1(i)", marks: "7.5", question_html: "What is an Array? Write a C program to merge two sorted arrays into a single sorted array.", has_diagram: false },
      { q_no: "1(ii)", marks: "7.5", question_html: "Differentiate static and dynamic memory allocation. Explain malloc(), calloc(), realloc(), and free().", has_diagram: false },
      { q_no: "2(i)", marks: "7.5", question_html: "What is a Stack? Why is it LIFO? Write algorithms for PUSH and POP operations.", has_diagram: false },
      { q_no: "2(ii)", marks: "7.5", question_html: "Convert infix expression to prefix: (A+B*C*(M*N^P+T)-G+H).", has_diagram: false },
      { q_no: "3(i)", marks: "7.5", question_html: "What is Tree? Describe tree terminologies (root, leaf, height, depth, level).", has_diagram: false },
      { q_no: "3(ii)", marks: "7.5", question_html: "Describe single and double rotations (LL, RR, LR, RL) on AVL trees with diagrams.", has_diagram: true },
      { q_no: "4(i)", marks: "7.5", question_html: "Write an algorithm for Binary Search in a sorted array and evaluate its time complexity.", has_diagram: false },
      { q_no: "4(ii)", marks: "7.5", question_html: "Write algorithm for Bubble Sort. Compare Separate Chaining vs Linear Probing in hashing.", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> What do you mean by an Array? Write a complete program in C to merge two pre-sorted integer arrays into a single sorted array with $O(m + n)$ time complexity.</p>
        <p class="mt-2"><strong>(ii)</strong> Differentiate between static and dynamic memory allocation. Explain the syntax and operation of dynamic memory management functions in C: <code>malloc()</code>, <code>calloc()</code>, <code>realloc()</code>, and <code>free()</code> with illustrative examples.</p>
        ${makeOr()}
        <p><strong>(i)</strong> Explain different types of linked lists (singly linked list, doubly linked list, circular linked list) with node structure diagrams and memory pointers.</p>
        <p class="mt-2"><strong>(ii)</strong> Write an algorithm and C function to insert a new node at the beginning of a linear singly linked list.</p>
      `);

      const q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> What is a stack? Why is it known as a Last-In, First-Out (LIFO) structure? Write step-by-step algorithms and C implementations for <code>PUSH</code> and <code>POP</code> operations with overflow and underflow conditions.</p>
        <p class="mt-2"><strong>(ii)</strong> Convert the following infix expression into prefix notation using operator precedence and associativity stack rules:</p>
        <div class="katex-display my-2 text-center">$$E: (A + B * C * (M * N^P + T) - G + H)$$</div>
        ${makeOr()}
        <p><strong>(i)</strong> What is a queue? Why is it known as a First-In, First-Out (FIFO) structure? Write an algorithm to insert (enqueue) and delete (dequeue) elements from a linear queue using an array.</p>
        <p class="mt-2"><strong>(ii)</strong> What is a circular queue? Write insertion and deletion procedures in a circular queue, demonstrating how the modulo operator ($(rear + 1) \\% MAX$) overcomes memory wastage in linear queues.</p>
      `);

      const q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> What is a Tree? Describe the fundamental terminologies used in trees: Root, Node Degree, Leaf/Terminal node, Depth, Height, Path, and Level.</p>
        <p class="mt-2"><strong>(ii)</strong> Describe the algorithms used to perform Single and Double rotations on an AVL tree (LL, RR, LR, RL rotation) to maintain the balance factor $\\{-1, 0, +1\\}$.</p>
        <figure class="q-diagram my-3 text-center">
          <svg viewBox="0 0 460 150" width="100%" height="150" role="img" aria-label="AVL Tree Single Right and Left Rotation Diagram" class="mx-auto max-w-md">
            <circle cx="80" cy="30" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="80" y="34" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Z</text>
            <line x1="70" y1="42" x2="50" y2="70" stroke="#64748B" stroke-width="1.5"/>
            <circle cx="45" cy="80" r="14" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/><text x="45" y="84" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">Y</text>
            <line x1="35" y1="92" x2="20" y2="120" stroke="#64748B" stroke-width="1.5"/>
            <circle cx="20" cy="130" r="12" fill="#DBEAFE" stroke="#1D4ED8" stroke-width="1.5"/><text x="20" y="134" font-family="monospace" font-weight="bold" fill="#1E40AF" font-size="10" text-anchor="middle">X</text>

            <path d="M 120 75 L 170 75" stroke="#2563EB" stroke-width="2" marker-end="url(#arrow)"/>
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
        <p><strong>(i)</strong> Explain various graph representation techniques: Adjacency Matrix and Adjacency List with diagrams, memory requirements, and edge-lookup efficiency.</p>
        <p class="mt-2"><strong>(ii)</strong> Differentiate between Depth-First Search (DFS) and Breadth-First Search (BFS) graph traversal algorithms in terms of data structures used (Stack vs Queue) and traversal order.</p>
      `);

      const q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> Write an algorithm to search for a target element in a sorted array using Binary Search. Analyze its best, worst, and average-case time complexities.</p>
        <p class="mt-2"><strong>(ii)</strong> Write the Bubble Sort algorithm. Show step-by-step trace for sorting the list <code>[64, 34, 25, 12, 22, 11, 90]</code> and prove its $O(n^2)$ time complexity.</p>
        ${makeOr()}
        <p><strong>(i)</strong> Write the Merge Sort algorithm based on Divide and Conquer. State and solve its recurrence relation $T(n) = 2T(n/2) + O(n)$.</p>
        <p class="mt-2"><strong>(ii)</strong> Compare and contrast Separate Chaining (open hashing) with Linear Probing (closed hashing / open addressing) for collision resolution in hash tables.</p>
      `);

      return makeSection("Unit 1 - Arrays & Memory Allocation", q1) + "\n" +
             makeSection("Unit 2 - Stacks, Expressions & Queues", q2) + "\n" +
             makeSection("Unit 3 - Trees, AVL Trees & Graphs", q3) + "\n" +
             makeSection("Unit 4 - Searching, Sorting & Hashing", q4);
    }
  },

  // 41: MCA 2nd Sem DBMS CA-2.2 (5d6b6b7e-3680-42df-aee7-409bcb1fe0df)
  {
    id: "5d6b6b7e-3680-42df-aee7-409bcb1fe0df",
    title: "MCA 2nd Semester Database Management Systems (CA-2.2 2025)",
    questions: [
      { q_no: "1", marks: "15", question_html: "Explain data models in DBMS: Relational, Hierarchical, Network, and Object-Oriented models.", has_diagram: false },
      { q_no: "2", marks: "15", question_html: "What is Relational Algebra? Explain fundamental operations (Select, Project, Union, Set Difference, Cartesian Product, Rename) with examples.", has_diagram: false },
      { q_no: "3", marks: "15", question_html: "Explain Transaction Processing and ACID properties (Atomicity, Consistency, Isolation, Durability) with an example.", has_diagram: false },
      { q_no: "4", marks: "15", question_html: "Write a detailed note on SQL commands: DDL, DML, and DCL with syntax and examples.", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "15 Marks", `
        <p>Explain the different types of data models in DBMS (Hierarchical Model, Network Model, Relational Model, and Object-Oriented Model) with suitable schematic structures and comparative advantages.</p>
        ${makeOr()}
        <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
        <p class="mt-2"><strong>(a)</strong> Write short notes on Entity-Relationship (ER) Model and its core components: Entities (strong, weak), Attributes (simple, composite, multivalued, derived, key), and Relationships (cardinality ratios 1:1, 1:N, M:N).</p>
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

            <!-- Attributes -->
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
        <p class="mt-2"><strong>(b)</strong> What is Data Independence? Explain Physical Data Independence versus Logical Data Independence in the 3-schema ANSI/SPARC architecture.</p>
      `);

      const q2 = makeQ("2", "15 Marks", `
        <p>What is Relational Algebra? Explain fundamental and derived operations with suitable schema and examples: Selection ($\\sigma$), Projection ($\\pi$), Union ($\\cup$), Set Difference ($-$), Cartesian Product ($\\times$), Rename ($\\rho$), and Natural Join ($\\bowtie$).</p>
        ${makeOr()}
        <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
        <p class="mt-2"><strong>(a)</strong> Explain the differences between Relational Algebra (procedural query language) and Relational Calculus (Tuple Relational Calculus and Domain Relational Calculus - non-procedural/declarative query languages).</p>
        <p class="mt-2"><strong>(b)</strong> Write a short note on Query Optimization techniques. Explain heuristic optimization using relational algebra expression query trees and cost-based evaluation.</p>
      `);

      const q3 = makeQ("3", "15 Marks", `
        <p>Explain Transaction Processing in DBMS. Describe the ACID properties (Atomicity, Consistency, Isolation, Durability) with a real-world bank fund transfer transaction example.</p>
        ${makeOr()}
        <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
        <p class="mt-2"><strong>(a)</strong> What is Normalization? Explain First Normal Form (1NF), Second Normal Form (2NF), and Third Normal Form (3NF) with functional dependencies and decomposing examples.</p>
        <p class="mt-2"><strong>(b)</strong> Explain Concurrency Control in DBMS. Describe Shared and Exclusive locking, Two-Phase Locking (2PL) protocol, and how locking prevents dirty reads and lost updates.</p>
      `);

      const q4 = makeQ("4", "15 Marks", `
        <p>Write a detailed note on SQL commands. Categorize and demonstrate with syntaxes and working examples: Data Definition Language (<code>CREATE</code>, <code>ALTER</code>, <code>DROP</code>, <code>TRUNCATE</code>), Data Manipulation Language (<code>SELECT</code>, <code>INSERT</code>, <code>UPDATE</code>, <code>DELETE</code>), and Data Control Language (<code>GRANT</code>, <code>REVOKE</code>).</p>
        ${makeOr()}
        <p><strong>Short notes: [7.5 + 7.5 = 15 Marks]</strong></p>
        <p class="mt-2"><strong>(a)</strong> What is a Distributed Database? Explain homogeneous versus heterogeneous distributed databases and architectural transparency.</p>
        <p class="mt-2"><strong>(b)</strong> Explain the different data types supported in SQL: Character (<code>CHAR</code>, <code>VARCHAR2</code>), Numeric (<code>INT</code>, <code>FLOAT</code>, <code>NUMBER</code>), Date/Time (<code>DATE</code>, <code>TIMESTAMP</code>), and Large Objects (<code>BLOB</code>, <code>CLOB</code>).</p>
      `);

      return makeSection("Unit 1 - Data Models & ER Architecture", q1) + "\n" +
             makeSection("Unit 2 - Relational Algebra & Query Optimization", q2) + "\n" +
             makeSection("Unit 3 - Transactions, Concurrency & Normalization", q3) + "\n" +
             makeSection("Unit 4 - SQL Commands & Distributed Databases", q4);
    }
  },

  // 42: MCA 1st Sem Programming in C CA-1.2 (697a3fe1-b101-49ab-a193-a6de695ab0f3)
  {
    id: "697a3fe1-b101-49ab-a193-a6de695ab0f3",
    title: "MCA 1st Semester Programming in C (CA-1.2 2025)",
    questions: [
      { q_no: "1(i)", marks: "7.5", question_html: "Define keyword and identifier. Explain fundamental data types in C with memory sizes.", has_diagram: false },
      { q_no: "1(ii)", marks: "7.5", question_html: "Explain operators in C: Arithmetic, Relational, Logical, Bitwise, and Conditional operators.", has_diagram: false },
      { q_no: "2(i)", marks: "7.5", question_html: "What is an Array? Write a C program to perform addition of two 3-dimensional matrices.", has_diagram: false },
      { q_no: "2(ii)", marks: "7.5", question_html: "What is a Pointer? Write a C program to swap two numbers using call by reference pointers.", has_diagram: false },
      { q_no: "3(i)", marks: "7.5", question_html: "Explain function declaration, function definition, and function call with examples.", has_diagram: false },
      { q_no: "3(ii)", marks: "7.5", question_html: "Explain parameter passing mechanisms: Call by Value versus Call by Reference in C.", has_diagram: false },
      { q_no: "4(i)", marks: "7.5", question_html: "Differentiate between Structure and Union in C with memory layout examples.", has_diagram: false },
      { q_no: "4(ii)", marks: "7.5", question_html: "Write a C program to read a text file and display contents with sequential line numbers.", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> Define keyword and identifier in C. What is a data type? Explain fundamental data types (<code>int</code>, <code>char</code>, <code>float</code>, <code>double</code>) and qualifiers (<code>short</code>, <code>long</code>, <code>signed</code>, <code>unsigned</code>) with their byte storage and ranges.</p>
        <p class="mt-2"><strong>(ii)</strong> Explain different types of operators used in C: Arithmetic, Relational, Logical, Assignment, Increment/Decrement, Bitwise, and Ternary (Conditional) operators with precedence and associativity.</p>
        ${makeOr()}
        <p><strong>(i)</strong> What are looping statements in C? Explain entry-controlled (<code>for</code>, <code>while</code>) and exit-controlled (<code>do-while</code>) loops with syntax, flowcharts, and code examples.</p>
        <p class="mt-2"><strong>(ii)</strong> Explain with code examples various decision-making statements in C: Simple <code>if</code>, <code>if-else</code>, Nested <code>if-else</code>, <code>else-if</code> ladder, and <code>switch-case</code> statement.</p>
      `);

      const q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> What do you mean by an Array? Write a program in C to add two multidimensional (3D / 2D) matrices and display the resultant matrix.</p>
        <p class="mt-2"><strong>(ii)</strong> What is a pointer? What are the different types of pointers (Null, Void, Wild, Dangling)? Write a program to swap two numbers using pointer concepts (call by reference).</p>
        ${makeOr()}
        <p><strong>(i)</strong> Explain Array of Pointers (e.g., <code>int *arr[5];</code>) and Pointer to an Array (e.g., <code>int (*ptr)[5];</code>) with syntax and memory diagrams for each.</p>
        <p class="mt-2"><strong>(ii)</strong> Explain standard string manipulation library functions in <code>&lt;string.h&gt;</code>: <code>strlen()</code>, <code>strcpy()</code>, <code>strcat()</code>, and <code>strcmp()</code> with code demonstrations.</p>
      `);

      const q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> With code examples, explain function declaration (prototype), function definition, and function call in C. Discuss user-defined vs library functions.</p>
        <p class="mt-2"><strong>(ii)</strong> How are arguments passed to functions? Explain Call by Value and Call by Reference with variable value traces and memory representations.</p>
        ${makeOr()}
        <p><strong>(i)</strong> What do you mean by a recursive function? Write a C program to calculate the factorial of a positive integer using recursion and draw its call stack trace.</p>
        <p class="mt-2"><strong>(ii)</strong> Specify the four storage classes in C: <code>auto</code>, <code>register</code>, <code>static</code>, and <code>extern</code> with their storage location, initial default value, scope, and lifetime.</p>
      `);

      const q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
        <p><strong>(i)</strong> Differentiate between Structure and Union in C in terms of syntax, memory allocation, member access, and simultaneous storage with memory alignment diagrams.</p>
        <p class="mt-2"><strong>(ii)</strong> What is an Array of Structures in C? How do you declare, initialize, and access elements of an array of structures? Illustrate with a Student records example.</p>
        ${makeOr()}
        <p><strong>(i)</strong> Explain file operations in C: opening (<code>fopen</code> modes <code>r, w, a, r+</code>), closing (<code>fclose</code>), character I/O (<code>fgetc</code>, <code>fputc</code>), and formatted I/O (<code>fprintf</code>, <code>fscanf</code>).</p>
        <p class="mt-2"><strong>(ii)</strong> Write a complete C program to read an existing text file and display its contents on the console with line numbers prefixed before each line.</p>
      `);

      return makeSection("Unit 1 - C Tokens, Operators & Control Flow", q1) + "\n" +
             makeSection("Unit 2 - Arrays, Pointers & Strings", q2) + "\n" +
             makeSection("Unit 3 - Functions, Recursion & Storage Classes", q3) + "\n" +
             makeSection("Unit 4 - Structures, Unions & File Handling", q4);
    }
  },

  // 43: MCA 2nd Sem Numerical Methods Mid (e1b1d356-f969-411a-b589-18c79072d5ca)
  {
    id: "e1b1d356-f969-411a-b589-18c79072d5ca",
    title: "MCA 2nd Semester Numerical Methods Mid-Semester Examination (CA-2.5 2025)",
    questions: [
      { q_no: "1(a)", marks: "12", question_html: "Find unique polynomial of degree 2 or less such that f(0)=1, f(1)=3, f(3)=55 using Lagrange interpolation.", has_diagram: false },
      { q_no: "1(b)", marks: "12", question_html: "Define types of error. If x' = 0.5000 * 10^2 is approximated by x = 0.5100 * 10^2, find absolute, relative, and percentage errors.", has_diagram: false },
      { q_no: "2(a)", marks: "4", question_html: "Convert octals to hexadecimal: (32.15)_8 and (102.63)_8.", has_diagram: false },
      { q_no: "2(b)", marks: "4", question_html: "Convert decimals to binary: (45.625)_10 and (25.7)_10.", has_diagram: false },
      { q_no: "2(c)", marks: "4", question_html: "Round off to three significant figures: 59.247, 0.80763, 1.257, 93529.", has_diagram: false },
      { q_no: "2(d)", marks: "4", question_html: "Find interpolating polynomial of degree 1 or less such that f(0)=3, f(1)=21 using Lagrange interpolation.", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "1 × 12 = 12 Marks", `
        <p><strong>Answer any one:</strong></p>
        <p class="mt-2"><strong>(a)</strong> Find the unique polynomial of degree 2 or less such that $f(0) = 1$, $f(1) = 3$, and $f(3) = 55$ using Lagrange's interpolation formula:</p>
        <div class="katex-display my-2 text-center">$$P(x) = \\sum_{i=0}^n L_i(x) f(x_i), \\quad L_i(x) = \\prod_{j \\neq i} \\frac{x - x_j}{x_i - x_j}$$</div>
        ${makeOr()}
        <p class="mt-2"><strong>(b)</strong> Define Absolute Error, Relative Error, and Percentage Error. Solve: Suppose true value $x\' = 0.5000 \\times 10^2$ is approximated by $x = 0.5100 \\times 10^2$. Calculate the absolute error, relative error, and percentage error.</p>
      `);

      const q2 = makeQ("2", "2 × 4 = 8 Marks", `
        <p><strong>Answer any TWO:</strong></p>
        <ol class="sub-questions">
          <li><strong>(a)</strong> Convert the following octal numbers to their hexadecimal equivalents:
            <ol type="i" class="mt-1 pl-4">
              <li>$(32.15)_8$</li>
              <li>$(102.63)_8$</li>
            </ol>
          </li>
          <li><strong>(b)</strong> Convert the following decimal numbers to their binary equivalents:
            <ol type="i" class="mt-1 pl-4">
              <li>$(45.625)_{10}$</li>
              <li>$(25.7)_{10}$</li>
            </ol>
          </li>
          <li><strong>(c)</strong> Round off the following numbers to three significant figures:
            <ol type="i" class="mt-1 pl-4">
              <li>$59.247$</li>
              <li>$0.80763$</li>
              <li>$1.257$</li>
              <li>$93529$</li>
            </ol>
          </li>
          <li><strong>(d)</strong> Find the interpolating polynomial of degree 1 or less such that $f(0) = 3$ and $f(1) = 21$ using Lagrange's interpolation formula.</li>
        </ol>
      `);

      return makeSection("Section-A - Long Problem", q1) + "\n" +
             makeSection("Section-B - Short Numerical Problems", q2);
    }
  },

  // 44: MCA 2nd Sem DAA Mid (b66c6966-5d7f-4746-899b-d4026bfd0f50)
  {
    id: "b66c6966-5d7f-4746-899b-d4026bfd0f50",
    title: "MCA 2nd Semester Design and Analysis of Algorithms Mid-Semester Examination (CA-2.4 2025)",
    questions: [
      { q_no: "1", marks: "12", question_html: "What is Asymptotic notation? Describe Big-O, Big-Omega, Big-Theta, Little-o, and Little-omega with formal definitions and graphs.", has_diagram: false },
      { q_no: "2(a)", marks: "4", question_html: "Recurrence relations and Master Theorem for divide and conquer algorithms.", has_diagram: false },
      { q_no: "2(b)", marks: "4", question_html: "Priority Queue implementation using Binary Min-Heap and Max-Heap.", has_diagram: false },
      { q_no: "2(c)", marks: "4", question_html: "Quick Sort algorithm and Lomuto/Hoare partitioning analysis.", has_diagram: false },
      { q_no: "2(d)", marks: "4", question_html: "Disjoint Set data structure (Union-Find with path compression).", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "1 × 12 = 12 Marks", `
        <p>What is Asymptotic notation? Describe different types of asymptotic notations: Big-$O$ (upper bound), Big-$\\Omega$ (lower bound), Big-$\\Theta$ (tight bound), Little-$o$, and Little-$\\omega$ with their formal mathematical definitions and graphical interpretations.</p>
        ${makeOr()}
        <p>Explain the Divide and Conquer design paradigm. Describe its general algorithmic schema and demonstrate with a detailed step-by-step example (Merge Sort or Binary Search), analyzing its divide, conquer, and combine costs.</p>
      `);

      const q2 = makeQ("2", "2 × 4 = 8 Marks", `
        <p><strong>Write short notes on any two:</strong></p>
        <ol class="sub-questions">
          <li><strong>(a)</strong> Recurrence relations and Master Theorem cases for solving $T(n) = aT(n/b) + f(n)$.</li>
          <li><strong>(b)</strong> Priority Queue: Operations (<code>Insert</code>, <code>Extract-Min</code>, <code>Decrease-Key</code>) and binary heap implementation.</li>
          <li><strong>(c)</strong> Quick Sort algorithm: Partitioning strategy, best-case $O(n \\log n)$, and worst-case $O(n^2)$ time complexity.</li>
          <li><strong>(d)</strong> Disjoint Set data structure: <code>Make-Set</code>, <code>Find-Set</code>, and <code>Union</code> with union by rank and path compression heuristics.</li>
        </ol>
      `);

      return makeSection("Section 1 - Core Algorithm Design", q1) + "\n" +
             makeSection("Section 2 - Short Conceptual Notes", q2);
    }
  },

  // 45: MCA 2nd Sem Computer Networks Mid (bcf2b2fc-bc02-491b-a63c-0610833bd52a)
  {
    id: "bcf2b2fc-bc02-491b-a63c-0610833bd52a",
    title: "MCA 2nd Semester Computer Networks Mid-Semester Examination (CA-2.3 2025)",
    questions: [
      { q_no: "1(a)", marks: "12", question_html: "Give a brief description of OSI 7-layer reference model and functions of each layer.", has_diagram: false },
      { q_no: "1(b)", marks: "12", question_html: "What is network topology? Describe Bus, Star, Ring, Mesh, and Hybrid topologies.", has_diagram: false },
      { q_no: "2(a)", marks: "4", question_html: "Difference between point-to-point and multipoint line configurations.", has_diagram: false },
      { q_no: "2(b)", marks: "4", question_html: "What is a protocol? Explain elements of a protocol: Syntax, Semantics, and Timing.", has_diagram: false },
      { q_no: "2(c)", marks: "4", question_html: "Describe transmission modes: Simplex, Half-Duplex, and Full-Duplex.", has_diagram: false },
      { q_no: "2(d)", marks: "4", question_html: "What is a network? Describe LAN, MAN, WAN, and PAN networks.", has_diagram: false }
    ],
    html: () => {
      const q1 = makeQ("1", "1 × 12 = 12 Marks", `
        <p><strong>Answer any One:</strong></p>
        <p class="mt-2"><strong>(a)</strong> Give a comprehensive description of the ISO-OSI 7-layer reference model. Detail the primary functions and protocols associated with each layer: Physical, Data Link, Network, Transport, Session, Presentation, and Application layers.</p>
        ${makeOr()}
        <p class="mt-2"><strong>(b)</strong> What is network topology? Describe various types of network physical topologies: Bus, Star, Ring, Mesh, and Tree/Hybrid topologies with structural diagrams, advantages, and limitations.</p>
      `);

      const q2 = makeQ("2", "2 × 4 = 8 Marks", `
        <p><strong>Answer any two:</strong></p>
        <ol class="sub-questions">
          <li><strong>(a)</strong> What is the difference between point-to-point and multipoint line configurations in telecommunications?</li>
          <li><strong>(b)</strong> What is a network protocol? What are the three key elements of a protocol: Syntax (data format/structure), Semantics (meaning of control information), and Timing (speed matching and sequencing)?</li>
          <li><strong>(c)</strong> Describe transmission modes: Simplex (unidirectional), Half-Duplex (bidirectional alternating), and Full-Duplex (simultaneous bidirectional) with real-world examples.</li>
          <li><strong>(d)</strong> What is a computer network? Describe different types of networks based on geographical scale: PAN (Personal Area Network), LAN (Local Area Network), MAN (Metropolitan Area Network), and WAN (Wide Area Network).</li>
        </ol>
      `);

      return makeSection("Section 1 - Reference Models & Topologies", q1) + "\n" +
             makeSection("Section 2 - Network Fundamentals & Communication Modes", q2);
    }
  }
];

// Combine all 15
const allBatch3 = [...partA, ...partB];

// Generate SQL with tagged dollar quotes
function generateSql(papers) {
  return papers.map(p => {
    const html = typeof p.html === 'function' ? p.html() : p.html;
    const jsonStr = JSON.stringify(p.questions);
    return `-- Paper: ${p.title} (${p.id})
UPDATE question_papers
SET
  extracted_questions_html = $BODY$${html}$BODY$,
  extracted_questions_json = $BODY$${jsonStr}$BODY$::jsonb,
  ocr_status = 'admin_verified',
  last_verified_at = NOW()
WHERE id = '${p.id}';
`;
  }).join('\n\n');
}

const sqlA = generateSql(partA);
const sqlB = generateSql(partB);

fs.writeFileSync(path.join(__dirname, 'batch3_partA.sql'), sqlA, 'utf8');
fs.writeFileSync(path.join(__dirname, 'batch3_partB.sql'), sqlB, 'utf8');

console.log('Batch 3 Part A SQL written:', partA.length, 'papers');
console.log('Batch 3 Part B SQL written:', partB.length, 'papers');
