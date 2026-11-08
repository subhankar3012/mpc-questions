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

// 31: MCA 3rd Sem Java (f3cb0a00-5956-4f3f-aa67-501b7cb746ba)
const p31_q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain the architectural features of Java. Describe JDK, JRE, and JVM with a neat block diagram showing their relationship.</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 460 210" width="100%" height="210" role="img" aria-label="JDK JRE JVM Architecture Diagram" class="mx-auto max-w-md">
      <rect x="10" y="10" width="440" height="190" rx="10" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/>
      <text x="30" y="35" font-family="monospace" font-weight="bold" fill="#1E40AF" font-size="14">Java Development Kit (JDK)</text>
      <text x="30" y="55" font-family="sans-serif" fill="#4B5563" font-size="11">Development Tools: javac, jdb, javadoc, jar</text>
      
      <rect x="30" y="70" width="400" height="115" rx="8" fill="#DBEAFE" stroke="#3B82F6" stroke-width="1.5"/>
      <text x="50" y="93" font-family="monospace" font-weight="bold" fill="#1E40AF" font-size="13">Java Runtime Environment (JRE)</text>
      <text x="50" y="110" font-family="sans-serif" fill="#4B5563" font-size="11">Core Class Libraries &amp; Supporting Files</text>

      <rect x="50" y="122" width="360" height="50" rx="6" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.5"/>
      <text x="70" y="145" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="12">Java Virtual Machine (JVM)</text>
      <text x="70" y="162" font-family="sans-serif" fill="#64748B" font-size="10">Class Loader Subsystem | Execution Engine (JIT) | Memory</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">JDK, JRE, and JVM containment architecture hierarchy</figcaption>
  </figure>
  <p class="mt-2"><strong>(b)</strong> Explain the different types of inheritance supported in Java. Why does Java not support multiple inheritance with classes?</p>
  ${makeOr()}
  <p><strong>(a)</strong> What is a constructor in Java? Explain constructor overloading with a suitable code demonstration.</p>
  <p class="mt-2"><strong>(b)</strong> Differentiate between method overloading (compile-time polymorphism) and method overriding (runtime polymorphism) in Java with code examples.</p>
`);

const p31_q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain package creation, importing, and the four access specifiers (public, protected, default, private) in Java with a table of visibility.</p>
  <p class="mt-2"><strong>(b)</strong> What is an interface? Explain how multiple inheritance is achieved using interfaces with a complete code example.</p>
  ${makeOr()}
  <p><strong>(a)</strong> What is exception handling in Java? Explain the role of <code>try</code>, <code>catch</code>, <code>finally</code>, <code>throw</code>, and <code>throws</code> keywords with program code.</p>
  <p class="mt-2"><strong>(b)</strong> Explain how to create and throw a custom user-defined checked exception in Java with an example.</p>
`);

const p31_q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> What is multithreading? Explain the complete life cycle of a thread in Java with a state transition diagram (New, Runnable, Running, Blocked/Waiting, Terminated).</p>
  <p class="mt-2"><strong>(b)</strong> Explain thread synchronization in Java using synchronized methods and blocks. How do <code>wait()</code>, <code>notify()</code>, and <code>notifyAll()</code> facilitate inter-thread communication?</p>
  ${makeOr()}
  <p><strong>(a)</strong> What is the Java Collections Framework? Compare <code>ArrayList</code>, <code>LinkedList</code>, <code>HashSet</code>, and <code>HashMap</code> in terms of performance and use cases.</p>
  <p class="mt-2"><strong>(b)</strong> What are Generics in Java? Explain generic classes, generic methods, and wildcards (<code>? extends T</code>, <code>? super T</code>) with examples.</p>
`);

const p31_q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain JDBC architecture and driver types. Write a complete JDBC program to connect to a MySQL database and retrieve student records.</p>
  <p class="mt-2"><strong>(b)</strong> Differentiate between <code>Statement</code>, <code>PreparedStatement</code>, and <code>CallableStatement</code> in JDBC with suitable code snippets.</p>
  ${makeOr()}
  <p><strong>(a)</strong> Explain the Java delegation event model in AWT/Swing. Write a Java program using <code>JFrame</code> and <code>ActionListener</code> to handle button click events.</p>
  <p class="mt-2"><strong>(b)</strong> Explain Java I/O Byte Streams vs Character Streams. Write a program using <code>FileInputStream</code> and <code>FileOutputStream</code> to copy contents from one file to another.</p>
`);

const p31_html = makeSection("Unit 1 - Object Oriented Concepts & Java Fundamentals", p31_q1) + "\n" +
  makeSection("Unit 2 - Packages, Interfaces & Exception Handling", p31_q2) + "\n" +
  makeSection("Unit 3 - Multithreading & Collections Framework", p31_q3) + "\n" +
  makeSection("Unit 4 - JDBC & GUI Event Handling", p31_q4);

// 32: Data Warehousing (ae2ac502-8f17-48ad-8ee4-47e501d51721)
const p32_q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain the three-tier Data Warehouse Architecture with a neat schematic diagram detailing the bottom tier (data warehouse server), middle tier (OLAP server), and top tier (front-end client tools).</p>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 460 210" width="100%" height="210" role="img" aria-label="Three-tier Data Warehouse Architecture Diagram" class="mx-auto max-w-md">
      <rect x="20" y="10" width="420" height="45" rx="6" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
      <text x="230" y="32" font-family="monospace" font-weight="bold" fill="#1E40AF" font-size="12" text-anchor="middle">Top Tier: Front-End Tools</text>
      <text x="230" y="47" font-family="sans-serif" fill="#4B5563" font-size="10" text-anchor="middle">Query, Reporting, Data Mining, Analysis (OLAP)</text>

      <line x1="230" y1="55" x2="230" y2="75" stroke="#64748B" stroke-width="2"/>
      
      <rect x="20" y="75" width="420" height="45" rx="6" fill="#F0FDF4" stroke="#16A34A" stroke-width="1.5"/>
      <text x="230" y="97" font-family="monospace" font-weight="bold" fill="#15803D" font-size="12" text-anchor="middle">Middle Tier: OLAP Server</text>
      <text x="230" y="112" font-family="sans-serif" fill="#4B5563" font-size="10" text-anchor="middle">ROLAP / MOLAP / HOLAP Engines</text>

      <line x1="230" y1="120" x2="230" y2="140" stroke="#64748B" stroke-width="2"/>

      <rect x="20" y="140" width="420" height="55" rx="6" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5"/>
      <text x="230" y="162" font-family="monospace" font-weight="bold" fill="#B45309" font-size="12" text-anchor="middle">Bottom Tier: Data Warehouse Database Server</text>
      <text x="230" y="177" font-family="sans-serif" fill="#4B5563" font-size="10" text-anchor="middle">Data Repository (Data Warehouse &amp; Data Marts) + Metadata Repository</text>
      <text x="230" y="189" font-family="sans-serif" fill="#6B7280" font-size="9" text-anchor="middle">Data Extraction, Cleaning &amp; Transformation (ETL Tools)</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">Three-tier data warehouse architectural framework</figcaption>
  </figure>
  <p class="mt-2"><strong>(b)</strong> Differentiate between OLTP and OLAP systems. Explain Star Schema and Snowflake Schema multidimensional data models with example schema diagrams.</p>
  ${makeOr()}
  <p><strong>(a)</strong> Explain the ETL (Extract, Transform, Load) process in data warehousing and describe data staging and metadata management.</p>
  <p class="mt-2"><strong>(b)</strong> What is a Data Mart? Explain the core OLAP operations: Roll-up, Drill-down, Slice, Dice, and Pivot with illustrative cube diagrams.</p>
`);

const p32_q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> What is Data Mining? Explain the Knowledge Discovery in Databases (KDD) process steps: Data Cleaning, Integration, Selection, Transformation, Mining, Pattern Evaluation, and Knowledge Presentation.</p>
  <p class="mt-2"><strong>(b)</strong> Explain the Apriori algorithm for mining frequent itemsets and association rules. Define Support, Confidence, and Lift with mathematical formulas.</p>
  ${makeOr()}
  <p><strong>(a)</strong> What is data preprocessing? Explain major data cleaning methods for handling missing values and noisy data (Binning, Regression, Clustering).</p>
  <p class="mt-2"><strong>(b)</strong> Explain the FP-Tree (Frequent Pattern Tree) growth algorithm. Why is FP-Growth more computationally efficient than Apriori?</p>
`);

const p32_q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain Decision Tree induction for classification. Describe how splitting attribute selection is performed using Information Gain ($Entropy$) and Gini Index.</p>
  <p class="mt-2"><strong>(b)</strong> Explain Naive Bayes classification with Bayes theorem formulation:</p>
  <div class="katex-display my-2 text-center">$$P(C_i | X) = \\frac{P(X | C_i) \\cdot P(C_i)}{P(X)}$$</div>
  ${makeOr()}
  <p><strong>(a)</strong> What is clustering? Differentiate between partitioning and hierarchical clustering methods.</p>
  <p class="mt-2"><strong>(b)</strong> Explain the $k$-means clustering algorithm with its step-by-step mathematical formulation and discuss its sensitivity to initial centroids and outliers.</p>
`);

const p32_q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain Web Mining and differentiate between Web Content Mining, Web Structure Mining (PageRank, HITS), and Web Usage Mining.</p>
  <p class="mt-2"><strong>(b)</strong> Explain Outlier Analysis in data mining. Describe statistical, distance-based, and density-based outlier detection techniques.</p>
  ${makeOr()}
  <p><strong>(a)</strong> Explain Spatial and Temporal Data Mining with real-world applications in GIS and financial forecasting.</p>
  <p class="mt-2"><strong>(b)</strong> Write short notes on:</p>
  <ol class="sub-questions">
    <li>Confusion Matrix metrics: Accuracy, Precision, Recall, and $F_1$-score</li>
    <li>Overfitting in classification models and decision tree pruning</li>
    <li>Cross-validation techniques ($k$-fold cross validation)</li>
  </ol>
`);

const p32_html = makeSection("Unit 1 - Data Warehousing & OLAP", p32_q1) + "\n" +
  makeSection("Unit 2 - Data Preprocessing & Association Rule Mining", p32_q2) + "\n" +
  makeSection("Unit 3 - Classification & Clustering Algorithms", p32_q3) + "\n" +
  makeSection("Unit 4 - Advanced Data Mining & Web Mining", p32_q4);

// 33: Computer Graphics (03f04cf9-da70-4ea4-8832-0e60158b768c)
const p33_q1 = makeQ("1", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain the Digital Differential Analyzer (DDA) line drawing algorithm. Calculate all intermediate pixel coordinates for a line segment between points $(2, 3)$ and $(8, 7)$.</p>
  <p class="mt-2"><strong>(b)</strong> Explain Bresenham's circle drawing algorithm with mathematical derivation of initial decision parameter $P_0 = 3 - 2r$.</p>
  ${makeOr()}
  <p><strong>(a)</strong> Explain Boundary-fill and Flood-fill algorithms for polygon filling. Differentiate between 4-connected and 8-connected boundary fill.</p>
  <p class="mt-2"><strong>(b)</strong> What is aliasing in raster graphics? Explain anti-aliasing techniques: supersampling, pre-filtering, and post-filtering.</p>
`);

const p33_q2 = makeQ("2", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain 2D geometric transformations: Translation, Rotation, and Scaling using homogeneous coordinate matrices. Derive composite matrix for rotation about an arbitrary point $(x_r, y_r)$.</p>
  <p class="mt-2"><strong>(b)</strong> Explain Cohen-Sutherland line clipping algorithm. Describe 4-bit region code assignment (TBRL) and line intersection formulas.</p>
  ${makeOr()}
  <p><strong>(a)</strong> Explain Sutherland-Hodgman polygon clipping algorithm with all four clipping cases (in-to-in, in-to-out, out-to-out, out-to-in).</p>
  <p class="mt-2"><strong>(b)</strong> Explain 2D reflection and shear transformations with their respective transformation matrices.</p>
`);

const p33_q3 = makeQ("3", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain Window-to-Viewport coordinate transformation. Derive the scaling factors $S_x$ and $S_y$ and write mapping equations to transform coordinates from world window to viewport display:</p>
  <div class="katex-display my-2 text-center">$$x_v = x_{vmin} + (x_w - x_{wmin}) \\cdot \\frac{x_{vmax} - x_{vmin}}{x_{wmax} - x_{wmin}}$$</div>
  <figure class="q-diagram my-3 text-center">
    <svg viewBox="0 0 460 170" width="100%" height="170" role="img" aria-label="Window to Viewport Coordinate Transformation Diagram" class="mx-auto max-w-md">
      <rect x="20" y="25" width="160" height="110" rx="4" fill="#F8FAFC" stroke="#64748B" stroke-width="1.5" stroke-dasharray="3,3"/>
      <text x="100" y="45" font-family="monospace" font-weight="bold" fill="#081C2C" font-size="11" text-anchor="middle">World Window</text>
      <polygon points="40,110 80,60 130,110" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.5"/>
      <text x="25" y="145" font-family="monospace" fill="#64748B" font-size="9">(xwmin, ywmin)</text>
      <text x="135" y="20" font-family="monospace" fill="#64748B" font-size="9">(xwmax, ywmax)</text>

      <path d="M 195 80 L 255 80" stroke="#2563EB" stroke-width="2"/>
      <text x="225" y="72" font-family="monospace" font-weight="bold" fill="#2563EB" font-size="10" text-anchor="middle">Mapping</text>

      <rect x="270" y="35" width="160" height="90" rx="4" fill="#EFF6FF" stroke="#2563EB" stroke-width="2"/>
      <text x="350" y="52" font-family="monospace" font-weight="bold" fill="#1E40AF" font-size="11" text-anchor="middle">Viewport (Screen)</text>
      <polygon points="290,105 330,65 390,105" fill="#BFDBFE" stroke="#1D4ED8" stroke-width="1.5"/>
      <text x="275" y="135" font-family="monospace" fill="#64748B" font-size="9">(xvmin, yvmin)</text>
      <text x="385" y="30" font-family="monospace" fill="#64748B" font-size="9">(xvmax, yvmax)</text>
    </svg>
    <figcaption class="text-[11px] font-mono text-[#64748B] mt-1.5">Window-to-viewport coordinate transformation mapping</figcaption>
  </figure>
  <p class="mt-2"><strong>(b)</strong> Differentiate between Parallel Projection (orthographic, oblique) and Perspective Projection (single, two, three vanishing points) with diagrams.</p>
  ${makeOr()}
  <p><strong>(a)</strong> Explain 3D geometric transformations: 3D translation, 3D scaling, and 3D rotation about X, Y, and Z axes using $4 \\times 4$ homogeneous coordinate matrices.</p>
  <p class="mt-2"><strong>(b)</strong> Explain the Depth-Buffer ($Z$-buffer) algorithm for hidden surface elimination with step-by-step algorithm and pseudo-code.</p>
`);

const p33_q4 = makeQ("4", "7.5 × 2 = 15 Marks", `
  <p><strong>(a)</strong> Explain Gouraud shading (intensity interpolation) and Phong shading (normal vector interpolation) models. Compare their visual quality, computational complexity, and specular highlights.</p>
  <p class="mt-2"><strong>(b)</strong> Explain Bezier curves. State their key mathematical properties: convex hull property, affine invariance, and write Bernstein polynomial formulation.</p>
  ${makeOr()}
  <p><strong>(a)</strong> Explain color models in computer graphics: RGB, CMYK, and HSV/HSL color spaces with diagrams and color reproduction applications.</p>
  <p class="mt-2"><strong>(b)</strong> Write short notes on:</p>
  <ol class="sub-questions">
    <li>Key-framing and morphing in computer animation</li>
    <li>Specular reflection and Phong illumination model: $I = I_a k_a + I_d k_d (N \\cdot L) + I_s k_s (R \\cdot V)^n$</li>
  </ol>
`);

const p33_html = makeSection("Unit 1 - Scan Conversion & Rasterization", p33_q1) + "\n" +
  makeSection("Unit 2 - 2D Transformations & Clipping", p33_q2) + "\n" +
  makeSection("Unit 3 - 3D Viewing & Visible Surface Detection", p33_q3) + "\n" +
  makeSection("Unit 4 - Illumination, Shading & Spline Curves", p33_q4);

// 34: Zool Physiology Mid (689052da-d25a-47f9-bffd-9a5655c3092d)
const p34_q1 = makeQ("1", "1 × 12 = 12 Marks", `
  <p><strong>Answer any one:</strong></p>
  <p class="mt-2"><strong>(a)</strong> Describe the molecular cascade of blood coagulation. Detail the intrinsic and extrinsic pathways leading to the common pathway of prothrombin activation, thrombin formation, and fibrin polymerization. Add a note on physiological and clinical anticoagulants (heparin, EDTA, warfarin).</p>
  ${makeOr()}
  <p class="mt-2"><strong>(b)</strong> Explain the cardiac cycle in mammals. Detail the atrial systole, ventricular systole (isovolumetric contraction, rapid ejection), and ventricular diastole (isovolumetric relaxation, rapid filling) along with corresponding pressure-volume changes.</p>
`);

const p34_q2 = makeQ("2", "2 × 4 = 8 Marks", `
  <p><strong>Answer any two:</strong></p>
  <ol class="sub-questions">
    <li><strong>(a)</strong> Structure and oxygen-carrying function of Hemoglobin. Explain cooperative binding and Hill coefficient.</li>
    <li><strong>(b)</strong> ABO blood group system, antigenic basis, and Erythroblastosis Fetalis due to Rh factor incompatibility during pregnancy.</li>
    <li><strong>(c)</strong> Neurogenic heart versus Myogenic heart with anatomical examples across animal taxa.</li>
    <li><strong>(d)</strong> Major blood plasma proteins (albumin, globulins, fibrinogen) and their physiological roles in maintaining oncotic pressure and immunity.</li>
  </ol>
`);

const p34_html = makeSection("Section-A - Long Answer Question", p34_q1) + "\n" +
  makeSection("Section-B - Short Notes", p34_q2);

// 35: Zool Chronobiology Mid (6227edbe-1467-496e-936c-3a28e741292d)
const p35_q1 = makeQ("1", "1 × 12 = 12 Marks", `
  <p><strong>Answer any one:</strong></p>
  <p class="mt-2"><strong>(a)</strong> Define Ecosystem. Describe its abiotic and biotic components, trophic structure, primary productivity (GPP, NPP), and energy flow through food chains and food webs with Lindeman's 10% law.</p>
  ${makeOr()}
  <p class="mt-2"><strong>(b)</strong> Discuss population growth dynamics. Formulate and compare the Exponential growth model ($\\frac{dN}{dt} = rN$) and Logistic growth model ($\\frac{dN}{dt} = rN\\left(1 - \\frac{N}{K}\\right)$), defining intrinsic rate of increase ($r$) and carrying capacity ($K$).</p>
`);

const p35_q2 = makeQ("2", "2 × 4 = 8 Marks", `
  <p><strong>Answer any two:</strong></p>
  <ol class="sub-questions">
    <li><strong>(a)</strong> Ecological niche concept: Differentiate between Hutchinson's fundamental niche and realized niche with Gause's competitive exclusion principle.</li>
    <li><strong>(b)</strong> Nitrogen cycle: Biological nitrogen fixation, nitrification (Nitrosomonas, Nitrobacter), assimilation, and denitrification.</li>
    <li><strong>(c)</strong> Ecological succession: Seral stages, pioneer community, and climax community in Hydrosere versus Xerosere.</li>
    <li><strong>(d)</strong> Biomagnification of persistent organic pollutants (DDT) and heavy metals (mercury) across trophic pyramids.</li>
  </ol>
`);

const p35_html = makeSection("Section-A - Long Answer Question", p35_q1) + "\n" +
  makeSection("Section-B - Short Notes", p35_q2);

// 36: Zool Physiology Reg (3cec8086-3e47-44b2-af30-ec5688cf51bd)
const p36_q1 = makeQ("1", "20 Marks", `
  <p><strong>(a)</strong> Describe the anatomy and physiology of the human/mammalian heart. Detail the structural components of the cardiac conduction system (SA node, AV node, Bundle of His, Purkinje fibers) and the origin and regulation of heartbeat.</p>
  ${makeOr()}
  <p><strong>(b)</strong> Explain the physiology of external and internal respiration: alveolar gas diffusion, oxygen and carbon dioxide transport in blood, the sigmoid oxy-hemoglobin dissociation curve, Bohr effect, and Haldane effect.</p>
`);

const p36_q2 = makeQ("2", "20 Marks", `
  <p><strong>(a)</strong> Discuss the organization of the Central Nervous System (CNS) in mammals. Describe the ionic mechanisms underlying resting membrane potential, generation of action potential, and saltatory conduction in myelinated nerve fibers.</p>
  ${makeOr()}
  <p><strong>(b)</strong> Describe the physiology of skeletal muscle contraction according to the sliding filament theory. Detail the molecular role of troponin, tropomyosin, calcium ions ($Ca^{2+}$), sarcoplasmic reticulum, and ATP hydrolysis in cross-bridge cycling.</p>
`);

const p36_q3 = makeQ("3", "20 Marks", `
  <p><strong>(a)</strong> Discuss the endocrine architecture of the pituitary gland (hypophysis cerebri). Detail the physiological actions and hypothalamic feedback regulation of anterior pituitary hormones ($GH$, $TSH$, $ACTH$, $FSH$, $LH$, $PRL$).</p>
  ${makeOr()}
  <p><strong>(b)</strong> Explain the physiology of urine formation in the mammalian nephron: glomerular ultrafiltration (GFR and Starling forces), tubular selective reabsorption, secretion, and the counter-current multiplier and exchanger mechanisms in the Loop of Henle and vasa recta.</p>
`);

const p36_q4 = makeQ("4", "20 Marks", `
  <p><strong>(a)</strong> Give a comprehensive comparative anatomical account of the evolution and modification of aortic arches in the vertebrate series from primitive chordates, elasmobranchs, teleosts, amphibians, reptiles, birds, to mammals with phylogenetic schematic diagrams.</p>
  ${makeOr()}
  <p><strong>(b)</strong> Explain the histology and endocrine regulation of mammalian reproduction. Describe spermatogenesis, oogenesis, ovarian cycle, and menstrual/estrous cycles with gonadotropin ($FSH$, $LH$) and steroid ($estrogen$, $progesterone$) regulation.</p>
`);

const p36_html = makeSection("Unit 1 - Cardiovascular & Respiratory Physiology", p36_q1) + "\n" +
  makeSection("Unit 2 - Neurophysiology & Muscular System", p36_q2) + "\n" +
  makeSection("Unit 3 - Endocrinology & Renal Excretory Physiology", p36_q3) + "\n" +
  makeSection("Unit 4 - Comparative Vertebrate Anatomy & Reproduction", p36_q4);

// 37: Zool Chronobiology Reg (d87ca212-8ec3-42c3-aecc-2f42aaad7141)
const p37_q1 = makeQ("1", "20 Marks", `
  <p><strong>(a)</strong> Define circadian rhythm. Describe the molecular transcription-translation autoregulatory feedback loop of biological clocks in mammals involving $CLOCK$, $BMAL1$, $PER$ (1, 2, 3), and $CRY$ (1, 2) proteins, and the central pacemaker role of the Suprachiasmatic Nucleus (SCN).</p>
  ${makeOr()}
  <p><strong>(b)</strong> Explain photoperiodism. Discuss physiological, neuroendocrine, and behavioral adaptations governing seasonal breeding and migration in birds and mammals.</p>
`);

const p37_q2 = makeQ("2", "20 Marks", `
  <p><strong>(a)</strong> Discuss aquatic ecosystem degradation by point and non-point pollution sources. Detail Biological Oxygen Demand (BOD), Chemical Oxygen Demand (COD), biomagnification of xenobiotics, and cultural eutrophication control strategies.</p>
  ${makeOr()}
  <p><strong>(b)</strong> Describe biogeochemical cycles in ecosystems. Detail the sedimentary Phosphorus cycle and gaseous Carbon cycle, highlighting anthropogenic perturbations and global climate change.</p>
`);

const p37_q3 = makeQ("3", "20 Marks", `
  <p><strong>(a)</strong> Discuss Darwinian evolutionary theory and the Modern Synthetic Theory of Evolution (Neo-Darwinism). Explain stabilizing, directional, and disruptive natural selection with graphical illustrations.</p>
  ${makeOr()}
  <p><strong>(b)</strong> State and prove the Hardy-Weinberg law of genetic equilibrium:</p>
  <div class="katex-display my-2 text-center">$$p^2 + 2pq + q^2 = 1$$</div>
  <p class="mt-1">Explain the five evolutionary evolutionary forces that upset Hardy-Weinberg equilibrium: mutation, gene flow/migration, genetic drift (founder effect and bottleneck), non-random mating, and natural selection.</p>
`);

const p37_q4 = makeQ("4", "20 Marks", `
  <p><strong>(a)</strong> Describe the concept of Molecular Clock in molecular phylogenetics. Explain neutral theory of molecular evolution, calculating divergence times from nucleotide and amino acid substitution rates, and constructing rooted phylogenetic trees.</p>
  ${makeOr()}
  <p><strong>(b)</strong> Write detailed notes on:</p>
  <ol class="sub-questions">
    <li>Allopatric, sympatric, and parapatric speciation mechanisms and reproductive isolating barriers (pre-zygotic and post-zygotic)</li>
    <li>Adaptive radiation in Galapagos Darwin's finches and Australian marsupials</li>
  </ol>
`);

const p37_html = makeSection("Unit 1 - Chronobiology & Biological Rhythms", p37_q1) + "\n" +
  makeSection("Unit 2 - Environmental Biology & Ecosystem Ecology", p37_q2) + "\n" +
  makeSection("Unit 3 - Evolutionary Mechanisms & Population Genetics", p37_q3) + "\n" +
  makeSection("Unit 4 - Molecular Evolution & Speciation", p37_q4);

const papersA = [
  { id: "f3cb0a00-5956-4f3f-aa67-501b7cb746ba", title: "MCA 3rd Sem Java (CA-3.1 2025)", html: p31_html, questions: [{ q_no: "1-4", marks: "60", question_html: "MCA Java 2025 Regular Full Paper" }] },
  { id: "ae2ac502-8f17-48ad-8ee4-47e501d51721", title: "MCA 3rd Sem Data Warehousing (CA-3.3 2025)", html: p32_html, questions: [{ q_no: "1-4", marks: "60", question_html: "MCA Data Warehousing 2025 Regular Full Paper" }] },
  { id: "03f04cf9-da70-4ea4-8832-0e60158b768c", title: "MCA 3rd Sem Computer Graphics (CA-3.5 2025)", html: p33_html, questions: [{ q_no: "1-4", marks: "60", question_html: "MCA Computer Graphics 2025 Regular Full Paper" }] },
  { id: "689052da-d25a-47f9-bffd-9a5655c3092d", title: "M.Sc Zool 2nd Sem Physiology Mid (CC-201 2025)", html: p34_html, questions: [{ q_no: "1-2", marks: "20", question_html: "Zool Physiology 2025 Mid Full Paper" }] },
  { id: "6227edbe-1467-496e-936c-3a28e741292d", title: "M.Sc Zool 2nd Sem Chronobiology Mid (CC-203 2025)", html: p35_html, questions: [{ q_no: "1-2", marks: "20", question_html: "Zool Chronobiology 2025 Mid Full Paper" }] },
  { id: "3cec8086-3e47-44b2-af30-ec5688cf51bd", title: "M.Sc Zool 2nd Sem Physiology Reg (CC-201 2025)", html: p36_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Physiology 2025 Regular Full Paper" }] },
  { id: "d87ca212-8ec3-42c3-aecc-2f42aaad7141", title: "M.Sc Zool 2nd Sem Chronobiology Reg (CC-203 2025)", html: p37_html, questions: [{ q_no: "1-4", marks: "80", question_html: "Zool Chronobiology 2025 Regular Full Paper" }] }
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

fs.writeFileSync(path.join(__dirname, 'batch3_partA.sql'), generateSql(papersA), 'utf8');
console.log('Batch 3 Part A SQL written:', papersA.length, 'papers');
