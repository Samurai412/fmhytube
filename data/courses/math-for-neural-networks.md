# Math for Neural Networks & Machine Learning — Companion Course Pack

**Format:** Watch (verified human-narrated video) → Read (2–4 min companion text lesson) → Practice (anti-guess quizzes + Study Scratchpad exercise)

**Target Learner:** Developers and self-learners comfortable with basic Python and high-school algebra who want real command of the math powering neural networks, backpropagation, loss functions, and Transformers.

## Course-Level Intended Learning Outcomes (ILOs)

By the end of this course, you will be able to:

1. **Represent** data, weights, and batches as vectors, matrices, and tensors, and verify tensor shapes across a forward pass.

2. **Interpret** dot products, norms, linear transformations, and matrix decompositions geometrically and in ML contexts (embeddings, similarity, PCA, LoRA).

3. **Apply** partial derivatives, gradients, and the multivariable chain rule to derive backpropagation on a small neural network by hand.

4. **Diagnose** training dynamics (learning rates, momentum, Adam, and vanishing/exploding gradients) using calculus and curvature intuition.

5. **Model** predictions and uncertainty with core probability distributions, Bayes' theorem, and Maximum Likelihood Estimation (MLE).

6. **Connect** linear algebra, probability, and information theory to derive standard loss functions and trace scaled dot-product attention end to end.

# Module 1: Linear Algebra I — Layers & Shapes

## Lesson 1.1: Vectors, Norms & Similarity

**Watch:** [Cosine Similarity, Clearly Explained!!!](https://www.youtube.com/watch?v=e9U0QAFbfLI) — *StatQuest with Josh Starmer (10:14)*

**ILO:** Compute dot products, $L_1$/$L_2$ norms, and cosine similarity; explain how they measure distance between embeddings.

### Companion Text Lesson

> **Bridge Note:** StatQuest uses simple word-count vectors to introduce cosine similarity. In modern neural networks, words, images, and users live as dense learned **embeddings** (e.g., 768-dimensional vectors). The exact same three formulas drive vector search, retrieval (RAG), and attention scores.

Start with three 2D vectors: $\mathbf{a} = [3, 4]$, $\mathbf{b} = [6, 8]$, and $\mathbf{c} = [4, -3]$.

1. **Vector Norms (Length):** A norm measures how large a vector is.

   * $L_1$ **norm (Manhattan):** sum of absolute values. $\|\mathbf{a}\|_1 = |3| + |4| = 7$.

   * $L_2$ **norm (Euclidean):** straight-line length. $\|\mathbf{a}\|_2 = \sqrt{3^2 + 4^2} = 5$.

2. **Dot Product (Alignment × Magnitude):** Multiply matching entries and sum.

   * $\mathbf{a} \cdot \mathbf{b} = (3)(6) + (4)(8) = 50$.

   * $\mathbf{a} \cdot \mathbf{c} = (3)(4) + (4)(-3) = 0$ (perpendicular / orthogonal).

3. **Cosine Similarity (Pure Direction):** Divide the dot product by both $L_2$ norms to strip away magnitude.

   * $\cos(\mathbf{a}, \mathbf{b}) = \frac{50}{5 \times 10} = 1.0$, even though their Euclidean distance $\|\mathbf{a} - \mathbf{b}\|_2 = 5$.

| Metric | Formula | Sensitive to Scale? | Where ML Uses It | 
| ----- | ----- | ----- | ----- | 
| $L_1$ **Norm** | $\sum_i |x_i|$ | Yes | Sparse regularization (Lasso / $L_1$ penalty) | 
| $L_2$ **Distance** | $\sqrt{\sum_i (x_i - y_i)^2}$ | Yes | k-NN, clustering, MSE loss | 
| **Dot Product** | $\sum_i x_i y_i$ | Yes | Linear layers, Transformer attention ($QK^\top$) | 
| **Cosine Similarity** | $\frac{\mathbf{x} \cdot \mathbf{y}}{|\mathbf{x}|_2 |\mathbf{y}|_2}$ | No | Semantic search, RAG, embedding retrieval | 

> **Common Trap:** Students often assume $\cos(\mathbf{u}, \mathbf{v}) = 1$ means $\mathbf{u}$ and $\mathbf{v}$ are close in Euclidean space. False—$[1, 2]$ and $[100, 200]$ have cosine similarity $1.0$, yet their $L_2$ distance is $221.37$. When embeddings are **unit-normalized** ($\|\mathbf{x}\|_2 = 1$), dot product and cosine similarity become identical, and ranking by Euclidean distance gives the exact same order.

### Quick Check Quiz

**Q1 (Exact Computation):** Given $\mathbf{u} = [1, -2, 2]$ and $\mathbf{v} = [2, 1, 0]$, compute $\|\mathbf{u}\|_1$, $\|\mathbf{u}\|_2$, and $\mathbf{u} \cdot \mathbf{v}$.

<details> <summary>Answer & Explanation</summary>

* $\|\mathbf{u}\|_1 = |1| + |-2| + |2| = \mathbf{5}$

* $\|\mathbf{u}\|_2 = \sqrt{1^2 + (-2)^2 + 2^2} = \sqrt{9} = \mathbf{3}$

* $\mathbf{u} \cdot \mathbf{v} = (1)(2) + (-2)(1) + (2)(0) = \mathbf{0}$ (they are orthogonal).

* *Common trap:* Forgetting absolute values in $\|\mathbf{u}\|_1$ (giving $1 - 2 + 2 = 1$). </details>

**Q2 (Predict the Effect):** You multiply every entry of vector $\mathbf{u}$ by $3$, leaving $\mathbf{v}$ unchanged. Which quantity stays identical?

* A) Euclidean distance $\|\mathbf{u} - \mathbf{v}\|_2$

* B) Raw dot product $\mathbf{u} \cdot \mathbf{v}$

* C) Cosine similarity $\cos(\mathbf{u}, \mathbf{v})$

* D) $L_1$ norm $\|\mathbf{u}\|_1$

<details> <summary>Answer & Explanation</summary>

**Correct: C.** Scaling $\mathbf{u}$ by a positive constant $3$ scales both numerator and denominator of cosine similarity by $3$, canceling out. (Note: multiplying by $-3$ would flip the sign!) </details>

**Q3 (Spot the Equivalence):** All document embeddings in your vector database are unit-normalized ($\|\mathbf{e}\|_2 = 1$). Why do production systems compute raw dot product instead of cosine similarity at query time?

* A) Dot product ignores angle

* B) Norms equal one already

* C) Cosine requires $L_1$ norms

* D) Dot product is always positive

<details> <summary>Answer & Explanation</summary>

**Correct: B.** When $\|\mathbf{q}\|_2 = \|\mathbf{d}\|_2 = 1$, $\frac{\mathbf{q}\cdot\mathbf{d}}{1 \cdot 1} = \mathbf{q}\cdot\mathbf{d}$. Skipping the norms saves square roots and divisions at scale. </details>

### Study Scratchpad Exercise

Given four toy embeddings:

* `king = [2, 2]`

* `queen = [4, 4]`

* `crown = [2, 1]`

* `apple = [-2, 2]`

1. Compute both **cosine similarity** and **Euclidean (**$L_2$**) distance** between `king` and each of the other three words.

2. Rank the three words from closest to farthest under each metric.

3. Write one sentence explaining why the #1 match flips between the two metrics.

**Self-Check Rubric:**

* \[ \] Computed exact dot products and $L_2$ norms before dividing.

* \[ \] Noticed `king` and `apple` have cosine similarity $0$ (orthogonal).

* \[ \] Identified that `queen` wins on cosine while `crown` wins on $L_2$ distance, and explained scale invariance.

<details> <summary>Worked Model Solution</summary>

* $\|\text{king}\|_2 = \sqrt{8} \approx 2.83$, $\|\text{queen}\|_2 = \sqrt{32} \approx 5.66$, $\|\text{crown}\|_2 = \sqrt{5} \approx 2.24$, $\|\text{apple}\|_2 = \sqrt{8} \approx 2.83$.

* **`king` vs `queen`:** dot $= 16$, $\cos = \frac{16}{\sqrt{256}} = \mathbf{1.00}$, $L_2 = \|[-2, -2]\|_2 = \sqrt{8} \approx \mathbf{2.83}$.

* **`king` vs `crown`:** dot $= 6$, $\cos = \frac{6}{\sqrt{40}} \approx \mathbf{0.949}$, $L_2 = \|[0, 1]\|_2 = \mathbf{1.00}$.

* **`king` vs `apple`:** dot $= 0$, $\cos = \mathbf{0.00}$, $L_2 = \|[4, 0]\|_2 = \mathbf{4.00}$.

* **Ranking:** Cosine: `queen` > `crown` > `apple`. Euclidean: `crown` > `queen` > `apple`.

* **Why it flips:** `queen` points in the exact same direction as `king` (so cosine = 1) but has double the magnitude, which penalizes its $L_2$ distance. </details>

## Lesson 1.2: Matrices as Transformations

**Watch:** [Linear transformations and matrices](https://www.youtube.com/watch?v=kYB8IZa5AuE) — *3Blue1Brown (10:59)*

**ILO:** Multiply matrices by vectors and interpret a dense layer $W\mathbf{x} + \mathbf{b}$ as rotating, scaling, and shifting space.

### Companion Text Lesson

> **Bridge Note:** 3Blue1Brown focuses on **pure linear** transformations ($W\mathbf{x}$), which always keep the origin fixed at $(0, 0)$. A neural network's dense (`Linear`) layer is **affine**: $\mathbf{z} = W\mathbf{x} + \mathbf{b}$. The weight matrix $W$ stretches, rotates, shears, or squashes space; the bias $\mathbf{b}$ shifts the entire grid away from the origin.

Think of matrix-vector multiplication in two equivalent ways:

1. **Column view (geometric):** The columns of $W$ tell you where the basis vectors $\hat{\imath} = [1, 0]^\top$ and $\hat{\jmath} = [0, 1]^\top$ land. Multiplying $W\mathbf{x}$ just takes $x_1(\text{col}_1) + x_2(\text{col}_2)$.

2. **Row view (neural net):** Each row of $W$ is one neuron's weight vector, taking a dot product with $\mathbf{x}$.

**Concrete Example:** Let $W = \begin{bmatrix} 2 & 0 \\ 0 & -1 \end{bmatrix}$, $\mathbf{b} = \begin{bmatrix} 1 \\ 3 \end{bmatrix}$, and $\mathbf{x} = \begin{bmatrix} 1 \\ 2 \end{bmatrix}$.

* $W\mathbf{x} = 1\begin{bmatrix} 2 \\ 0 \end{bmatrix} + 2\begin{bmatrix} 0 \\ -1 \end{bmatrix} = \begin{bmatrix} 2 \\ -2 \end{bmatrix}$ (stretches $x$ by $2\times$, flips $y$).

* Adding bias: $W\mathbf{x} + \mathbf{b} = \begin{bmatrix} 2 \\ -2 \end{bmatrix} + \begin{bmatrix} 1 \\ 3 \end{bmatrix} = \begin{bmatrix} 3 \\ 1 \end{bmatrix}$ (shifts right by 1, up by 3).

**Rectangular Matrices Change Dimensions:** Neural networks rarely use square matrices. A $3 \times 2$ matrix $W$ has 2 columns (each of height 3), meaning it embeds a 2D input into a 3D feature space. A $2 \times 3$ matrix projects 3D down into 2D.

> **Common Trap:** Without a nonlinear activation (like ReLU) between layers, stacking 10 dense layers $W_{10}(\dots W_2(W_1\mathbf{x}))$ collapses into a **single** linear transformation $W_{\text{eff}}\mathbf{x}$. Depth only adds expressive power because nonlinearities bend the transformed grid between matrix multiplications.

### Quick Check Quiz

**Q1 (Exact Computation):** Compute $W\mathbf{x} + \mathbf{b}$ for $W = \begin{bmatrix} 1 & 2 \\ -1 & 3 \end{bmatrix}$, $\mathbf{x} = \begin{bmatrix} 2 \\ 1 \end{bmatrix}$, $\mathbf{b} = \begin{bmatrix} -1 \\ 0 \end{bmatrix}$.

<details> <summary>Answer & Explanation</summary>

$W\mathbf{x} = \begin{bmatrix} 1(2) + 2(1) \\ -1(2) + 3(1) \end{bmatrix} = \begin{bmatrix} 4 \\ 1 \end{bmatrix}$. Adding $\mathbf{b} = \begin{bmatrix} -1 \\ 0 \end{bmatrix}$ gives $\mathbf{\begin{bmatrix} 3 \\ 1 \end{bmatrix}}$. </details>

**Q2 (Geometric Diagnosis):** What does the weight matrix $W = \begin{bmatrix} 2 & 1 \\ 4 & 2 \end{bmatrix}$ do to 2D input points?

* A) Rotates all points 90 degrees

* B) Collapses the plane onto a line

* C) Scales area up by factor four

* D) Reflects points across the y-axis

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Column 1 is $[2, 4]^\top = 2 \cdot [1, 2]^\top$ (a scalar multiple of Column 2). Both basis vectors land on the line $y = 2x$, so the determinant is $2(2) - 1(4) = 0$ and 2D space flattens onto a 1D line. </details>

**Q3 (Architecture Check):** A 3-layer MLP has no activation functions between layers: $\mathbf{y} = W_3(W_2(W_1\mathbf{x}))$. Compared to a single matrix $W\mathbf{x}$, its representational power is:

* A) Exponentially higher in depth

* B) Strictly identical to one layer

* C) Able to learn curved boundaries

* D) Dependent on hidden layer width

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Matrix multiplication is associative: $W_3(W_2(W_1\mathbf{x})) = (W_3 W_2 W_1)\mathbf{x} = W_{\text{eff}}\mathbf{x}$. Without activations, stacking linear layers is still just one linear map (unless a narrow hidden layer restricts rank). </details>

### Study Scratchpad Exercise

Take the unit square with corners $(0,0), (1,0), (0,1), (1,1)$ and the layer $W = \begin{bmatrix} 1 & 2 \\ 0 & 1 \end{bmatrix}$, $\mathbf{b} = \begin{bmatrix} 1 \\ -1 \end{bmatrix}$.

1. Compute the 4 transformed corners under $W\mathbf{x}$ alone, then under $W\mathbf{x} + \mathbf{b}$.

2. Name the geometric effect of $W$ (rotation, scaling, or shear) and state whether the area of the square changed.

3. Explain in one sentence why $(0,0)$ did not stay at the origin after adding $\mathbf{b}$.

**Self-Check Rubric:**

* \[ \] Transformed all 4 corners accurately for both $W\mathbf{x}$ and $W\mathbf{x} + \mathbf{b}$.

* \[ \] Identified $W$ as a horizontal shear with area preserved ($\det W = 1$).

* \[ \] Noted that adding $\mathbf{b} \neq \mathbf{0}$ translates the origin, making the layer affine rather than strictly linear.

<details> <summary>Worked Model Solution</summary>

1. Under $W\mathbf{x}$: $(0,0)\to(0,0)$, $(1,0)\to(1,0)$, $(0,1)\to(2,1)$, $(1,1)\to(3,1)$.

   Under $W\mathbf{x}+\mathbf{b}$: $(1,-1)$, $(2,-1)$, $(3,0)$, $(4,0)$.

2. **Horizontal shear**; area stays **1** because base $= 1$ and height $= 1$ ($\det(W) = 1\cdot 1 - 2\cdot 0 = 1$).

3. A bias shifts every point—including the origin—by $\mathbf{b}$, which allows decision boundaries (hyperplanes) not to pass through $(0,0)$. </details>

## Lesson 1.3: Matrix Multiplication & Batching

**Watch:** [Getting Matrix Dimensions Right (C1W4L03)](https://www.youtube.com/watch?v=yslMo3hSbqE) — *DeepLearningAI / Andrew Ng (11:10)*

**ILO:** Track tensor dimensions across batched matrix multiplications and spot shape mismatches before runtime.

### Companion Text Lesson

> **Bridge Note (Critical!):** Andrew Ng writes each sample as a **column**, so a batch of $m$ samples has shape `(D_in, m)` and he computes `W @ X + b`. Modern frameworks (**PyTorch, JAX, NumPy ML code**) write each sample as a **row**, so a batch of $B$ samples has shape `(B, D_in)` and computes `X @ W + b` (where `nn.Linear(D_in, D_out)` stores weights as `(D_out, D_in)` and internally runs `X @ W.T + b`). Always check which convention a paper or repo uses!

**The One Shape Rule to Memorize:** 

$$
(A \times \mathbf{K}) \;@\; (\mathbf{K} \times C) \;\longrightarrow\; (A \times C)
$$

* **Inner dimensions must match** ($\mathbf{K} = \mathbf{K}$).

* **Outer dimensions survive** ($A \times C$).

* **Higher-dimensional (batched) tensors:** Only the **last two** axes do matrix multiplication; all leading axes must match or broadcast. Example: `(B, H, T, D) @ (B, H, D, T) -> (B, H, T, T)`.

**Broadcasting Rule (Bias Addition):** Compare shapes from **right to left**. Two axes are compatible if they are equal or one of them is `1` (or missing). So `(32, 128) + (128,)` broadcasts `(128,)` across all 32 rows in the batch.

| Operation | Left Shape | Right Shape | Output Shape | Valid? | 
| ----- | ----- | ----- | ----- | ----- | 
| Dense forward | `(32, 784)` | `(784, 128)` | `(32, 128)` | Yes | 
| Bias add | `(32, 128)` | `(128,)` | `(32, 128)` | Yes (broadcast) | 
| Wrong transpose | `(32, 784)` | `(128, 784)` | Error | No (`784 != 128`) | 
| Batched attention | `(8, 12, 64, 32)` | `(8, 12, 32, 64)` | `(8, 12, 64, 64)` | Yes | 

> **Common Trap (The Silent Broadcast Bug):** In NumPy/PyTorch, adding a `(32,)` vector to a `(32, 1)` column vector does **not** raise an error—it broadcasts both into a **`(32, 32)` matrix**! Always verify intermediate shapes explicitly rather than assuming "no error = right math."

### Quick Check Quiz

**Q1 (Shape Debugging):** You have `X` of shape `(64, 512)`, `W1` of shape `(256, 512)`, and `b1` of shape `(256,)`. Write the exact valid expression using `@` and `.T` (transpose) and state the output shape.

<details> <summary>Answer & Explanation</summary>

**Expression:** `X @ W1.T + b1`

**Output shape:** `(64, 256)`.

`W1.T` has shape `(512, 256)`, so `(64, 512) @ (512, 256) -> (64, 256)`, and `b1: (256,)` broadcasts across the 64 batch items. </details>

**Q2 (Silent Bug Triage):** `preds` has shape `(16, 1)` and `targets` has shape `(16,)`. What is the shape of `preds - targets` in NumPy/PyTorch?

* A) `(16, 1)`

* B) `(16,)`

* C) `(16, 16)`

* D) Runtime shape error

<details> <summary>Answer & Explanation</summary>

**Correct: C.** Right-aligning `(16, 1)` and `(   16)` treats `(16,)` as `(1, 16)`, which broadcasts to `(16, 16)`—a classic silent MSE bug. Fix with `targets.unsqueeze(-1)` or `preds.squeeze(-1)`. </details>

**Q3 (Batched Tensor Trace):** Given `Q` of shape `(4, 8, 20, 64)` and `K` of shape `(4, 8, 20, 64)`, what is the output shape of `Q @ K.transpose(-2, -1)`?

<details> <summary>Answer & Explanation</summary>

**`(4, 8, 20, 20)`**. Swapping the last two axes of `K` gives `(4, 8, 64, 20)`. Multiplying `(20, 64) @ (64, 20)` over leading axes `(4, 8)` produces `(4, 8, 20, 20)` (one $20 \times 20$ attention score matrix per head per batch item). </details>

### Study Scratchpad Exercise

Fix all three broken pipelines below (PyTorch row-batch convention) and write the resulting output shape for each:

1. **Pipeline A:** `X: (16, 100)`, `W1: (100, 64)`, `W2: (10, 64)` → `X @ W1 @ W2`

2. **Pipeline B:** `X: (32, 784)`, `W: (784, 128)`, `b: (32,)` → `X @ W + b`

3. **Pipeline C (2-layer MLP):** Design exact shapes for `W1, b1, W2, b2` taking batch `X: (B, 50)` to hidden size `128` to `5` output classes, and count the total trainable parameters.

**Self-Check Rubric:**

* \[ \] Fixed Pipeline A with `W2.T` and got `(16, 10)`.

* \[ \] Caught that `b` in Pipeline B must be `(128,)` (output features, not batch size `32`).

* \[ \] Computed exact parameter count in Pipeline C (`W1 + b1 + W2 + b2`).

<details> <summary>Worked Model Solution</summary>

1. **Pipeline A:** `X @ W1 @ W2.T` → `(16, 100) @ (100, 64) @ (64, 10) = (16, 10)`.

2. **Pipeline B:** Bias matches output features, not batch size: change `b` to shape `(128,)` → output `(32, 128)`.

3. **Pipeline C:** `W1: (50, 128)`, `b1: (128,)`, `W2: (128, 5)`, `b2: (5,)`.

   Parameters: $(50 \times 128) + 128 + (128 \times 5) + 5 = 6{,}400 + 128 + 640 + 5 = \mathbf{7{,}173}$. </details>

# Module 2: Linear Algebra II — Structure & Compression

## Lesson 2.1: Basis, Span & Matrix Rank

**Watch:** [Independence, Basis, and Dimension](https://www.youtube.com/watch?v=eeMJg4uI7o0) — *MIT OpenCourseWare / Gilbert Strang (13:19)*

**ILO:** Identify linearly dependent features and explain what matrix rank implies for bottlenecks (e.g., low-rank adapters / LoRA).

### Companion Text Lesson

> **Bridge Note:** Strang teaches independence, basis, and dimension in pure linear algebra. In ML, those exact concepts answer two practical questions: *"Are any of my input features redundant?"* and *"How few numbers do I actually need to represent a huge weight matrix?"*

* **Span:** Every vector you can build via linear combinations $c_1\mathbf{v}_1 + \dots + c_k\mathbf{v}_k$.

* **Linear Independence:** No vector in the set can be built from the others (zero redundancy).

* **Basis & Dimension:** A minimal independent set that spans a space; the number of basis vectors is its **dimension**.

* **Matrix Rank:** The number of linearly independent columns (equivalently, rows) in a matrix $W \in \mathbb{R}^{m \times n}$. Always satisfies $\text{rank}(W) \le \min(m, n)$.

**Why Rank Matters in ML (Bottlenecks & LoRA):**

1. **Collinear features:** If column 3 of your dataset is `total = math + physics`, your 3-column feature matrix only has **rank 2**. Ordinary least squares $(X^\top X)^{-1}$ blows up because $X^\top X$ is singular.

2. **Low-Rank Bottlenecks & LoRA:** If you factor a weight update $\Delta W \in \mathbb{R}^{d \times d}$ into $\Delta W = B A$ where $B \in \mathbb{R}^{d \times r}$ and $A \in \mathbb{R}^{r \times d}$ ($r \ll d$), the product has rank at most $r$. For $d = 1024, r = 8$:

   * Full matrix: $1024^2 = 1{,}048{,}576$ parameters.

   * Rank-8 LoRA: $2 \times 1024 \times 8 = 16{,}384$ parameters ($64\times$ **smaller!**).

> **Common Trap:** A tall matrix with 1,000 rows and 5 columns can **never** have rank > 5. Likewise, a neural network bottleneck layer going `512 → 8 → 512` restricts the linear signal to at most an 8-dimensional subspace, regardless of how wide the outer layers are.

### Quick Check Quiz

**Q1 (Exact Rank):** What is the rank of $A = \begin{bmatrix} 1 & 2 & 3 \\ 2 & 4 & 6 \\ 0 & 1 & 1 \end{bmatrix}$?

<details> <summary>Answer & Explanation</summary>

**Rank = 2.** Row 2 is $2 \times$ Row 1 (dependent), and Column 3 = Column 1 + Column 2 (dependent). Rows 1 and 3 are independent, so rank is 2. </details>

**Q2 (Parameter Math):** A Transformer layer has weight matrix $W \in \mathbb{R}^{512 \times 512}$. Replacing $\Delta W$ with a rank-4 LoRA update $BA$ ($B \in \mathbb{R}^{512 \times 4}, A \in \mathbb{R}^{4 \times 512}$) reduces trainable parameters by a factor of:

* A) 32x

* B) 64x

* C) 128x

* D) 256x

<details> <summary>Answer & Explanation</summary>

**Correct: B (64x).** Full: $512^2 = 262{,}144$. LoRA: $2 \times 512 \times 4 = 4{,}096$. Ratio: $\frac{d^2}{2dr} = \frac{d}{2r} = \frac{512}{8} = \mathbf{64}$. (*Trap:* forgetting the factor of 2 gives $512/4 = 128$.) </details>

**Q3 (Conceptual Check):** You one-hot encode a 3-category feature (`Red`, `Green`, `Blue`) into 3 columns *and* include an all-ones bias column in linear regression. Why is the design matrix rank-deficient?

* A) One-hot columns contain zeros

* B) Three columns sum to ones

* C) Bias column has unit norm

* D) Features are not standardized

<details> <summary>Answer & Explanation</summary>

**Correct: B.** `Red + Green + Blue = [1, 1, ..., 1]` equals the bias column, creating a linear dependence (the "dummy variable trap"). </details>

### Study Scratchpad Exercise

1. Determine the rank of each matrix and explicitly write the linear dependence relation (if any):

   * $M_1 = \begin{bmatrix} 1 & 0 & 2 \\ 0 & 1 & -1 \end{bmatrix}$

   * $M_2 = \begin{bmatrix} 2 & -4 \\ -1 & 2 \end{bmatrix}$

   * $M_3 = \begin{bmatrix} 1 & 3 & 0 \\ 0 & 1 & 2 \\ 1 & 4 & 2 \end{bmatrix}$

2. A linear autoencoder maps `784 → 16 → 784` with weights $W_1 \in \mathbb{R}^{784 \times 16}$ and $W_2 \in \mathbb{R}^{16 \times 784}$. What is the maximum possible rank of the combined $784 \times 784$ map $W_1 W_2$, and how many parameters does it save compared to a full $784 \times 784$ matrix?

**Self-Check Rubric:**

* \[ \] Found exact ranks: $M_1 = 2$, $M_2 = 1$, $M_3 = 2$.

* \[ \] Wrote explicit column/row dependence equations for each.

* \[ \] Computed max rank $16$ and exact parameter savings ($589{,}568$ fewer parameters).

<details> <summary>Worked Model Solution</summary>

1. * $M_1$: **Rank 2** (Cols 1 & 2 are independent; $\text{col}_3 = 2\text{col}_1 - \text{col}_2$).

   * $M_2$: **Rank 1** ($\text{col}_2 = -2\text{col}_1$).

   * $M_3$: **Rank 2** ($\text{row}_3 = \text{row}_1 + \text{row}_2$).

2. Max rank of $W_1 W_2$ is **16** ($\text{rank}(AB) \le \min(\text{rank}(A), \text{rank}(B)) \le 16$).

   Full matrix: $784^2 = 614{,}656$ params. Autoencoder: $2 \times 784 \times 16 = 25{,}088$ params. Savings: $614{,}656 - 25{,}088 = \mathbf{589{,}568}$ parameters ($\approx 95.9\%$ fewer). </details>

## Lesson 2.2: Orthogonality & Projections

**Watch:** [Least squares approximation](https://www.youtube.com/watch?v=MC7l96tW8V8) — *Khan Academy (15:32)*

**ILO:** Project a vector onto a subspace and connect orthogonal projection to least-squares regression.

### Companion Text Lesson

> **Bridge Note:** Khan Academy jumps straight into multi-column least squares ($A^\top A\hat{\mathbf{x}} = A^\top\mathbf{b}$). Start with the 1D warmup below—the matrix formula is literally the exact same right-triangle geometry in higher dimensions.

**1D Projection Warmup:** Suppose you want the closest point on the line spanned by $\mathbf{u}$ to a target vector $\mathbf{y}$. Drop a perpendicular shadow from $\mathbf{y}$ onto $\mathbf{u}$: 

$$
\hat{\mathbf{y}} = \underbrace{\left(\frac{\mathbf{y} \cdot \mathbf{u}}{\mathbf{u} \cdot \mathbf{u}}\right)}_{\text{scalar } \hat{\beta}} \mathbf{u}, \qquad \text{residual } \mathbf{e} = \mathbf{y} - \hat{\mathbf{y}}
$$

 Why is $\hat{\mathbf{y}}$ the closest point? Because the residual $\mathbf{e}$ is **orthogonal** to $\mathbf{u}$ ($\mathbf{u} \cdot \mathbf{e} = 0$). By the Pythagorean theorem, any other point on the line forms a longer hypotenuse!

**From 1D to Least-Squares Regression (**$X\boldsymbol{\beta} \approx \mathbf{y}$**):** In ML, you usually have way more data rows than features, so $\mathbf{y}$ does not lie in $\text{col}(X)$—no exact solution exists. Instead, find $\hat{\boldsymbol{\beta}}$ that makes the residual $\mathbf{e} = \mathbf{y} - X\hat{\boldsymbol{\beta}}$ orthogonal to *every* column of $X$: 

$$
X^\top(\mathbf{y} - X\hat{\boldsymbol{\beta}}) = \mathbf{0} \implies X^\top X \hat{\boldsymbol{\beta}} = X^\top \mathbf{y} \implies \hat{\boldsymbol{\beta}} = (X^\top X)^{-1} X^\top \mathbf{y}
$$

| Dimension | Projection Formula | Orthogonality Condition | 
| ----- | ----- | ----- | 
| **1D (onto line** $\mathbf{u}$**)** | $\hat{\mathbf{y}} = \frac{\mathbf{u}^\top \mathbf{y}}{\mathbf{u}^\top \mathbf{u}} \mathbf{u}$ | $\mathbf{u}^\top(\mathbf{y} - \hat{\mathbf{y}}) = 0$ | 
| **Multi-D (onto** $\text{col}(X)$**)** | $\hat{\mathbf{y}} = X(X^\top X)^{-1}X^\top \mathbf{y}$ | $X^\top(\mathbf{y} - \hat{\mathbf{y}}) = \mathbf{0}$ | 

> **Common Trap:** Writing $(X^\top X)^{-1}$ assumes $X$ has **full column rank** (no collinear features from Lesson 2.1). If columns are linearly dependent, $X^\top X$ is singular and cannot be inverted—which is why ridge regression adds $\lambda I$ (`(X^T X + λI)^-1`) to guarantee invertibility.

### Quick Check Quiz

**Q1 (Exact Computation):** Project $\mathbf{y} = [3, 4]$ onto $\mathbf{u} = [1, 0]$. Give $\hat{\mathbf{y}}$, the residual $\mathbf{e}$, and verify $\mathbf{u}\cdot\mathbf{e}$.

<details> <summary>Answer & Explanation</summary>

$\hat{\beta} = \frac{3(1) + 4(0)}{1^2 + 0^2} = 3$, so $\hat{\mathbf{y}} = \mathbf{[3, 0]}$, residual $\mathbf{e} = [3, 4] - [3, 0] = \mathbf{[0, 4]}$, and $\mathbf{u}\cdot\mathbf{e} = 1(0) + 0(4) = \mathbf{0}$. </details>

**Q2 (Concept Check):** Geometrically, minimizing squared error $\|\mathbf{y} - X\boldsymbol{\beta}\|_2^2$ finds $\hat{\mathbf{y}} = X\hat{\boldsymbol{\beta}}$ such that the residual vector $\mathbf{e} = \mathbf{y} - \hat{\mathbf{y}}$ is:

* A) Parallel to the target $\mathbf{y}$

* B) Equal to the zero vector

* C) Orthogonal to $\text{col}(X)$

* D) Unit-length in every feature

<details> <summary>Answer & Explanation</summary>

**Correct: C.** The shortest distance from a point $\mathbf{y}$ to the subspace $\text{col}(X)$ is always perpendicular (orthogonal) to that subspace: $X^\top \mathbf{e} = \mathbf{0}$. </details>

**Q3 (Property Check):** Let $P = X(X^\top X)^{-1}X^\top$ be the projection matrix onto $\text{col}(X)$. What is $P^2 \mathbf{y}$?

* A) Always equals $\mathbf{0}$

* B) Doubles the vector length

* C) Equals $P\mathbf{y}$ unchanged

* D) Reverses the residual sign

<details> <summary>Answer & Explanation</summary>

**Correct: C.** Once $\mathbf{y}$ is projected into $\text{col}(X)$, projecting it a second time leaves it in place ($P^2 = P$, called **idempotence**). </details>

### Study Scratchpad Exercise

Fit a 1-feature linear regression without an intercept ($\hat{\mathbf{y}} = \beta \mathbf{x}$) to data $\mathbf{x} = [1, 1]^\top$, $\mathbf{y} = [2, 3]^\top$:

1. Compute $\hat{\beta}$ using the orthogonal projection formula.

2. Compute the prediction $\hat{\mathbf{y}}$, the residual $\mathbf{e} = \mathbf{y} - \hat{\mathbf{y}}$, and the squared error $\|\mathbf{e}\|_2^2$.

3. Verify numerically that $\mathbf{x} \cdot \mathbf{e} = 0$, and test one slightly different weight (e.g., $\beta = 2$) to confirm its squared error is strictly larger.

**Self-Check Rubric:**

* \[ \] Computed $\hat{\beta} = 2.5$ and $\hat{\mathbf{y}} = [2.5, 2.5]^\top$.

* \[ \] Verified $\mathbf{x} \cdot \mathbf{e} = 0$ and $\|\mathbf{e}\|_2^2 = 0.5$.

* \[ \] Confirmed a perturbed $\beta$ yields larger squared error.

<details> <summary>Worked Model Solution</summary>

1. $\hat{\beta} = \frac{\mathbf{x}\cdot\mathbf{y}}{\mathbf{x}\cdot\mathbf{x}} = \frac{1(2) + 1(3)}{1^2 + 1^2} = \frac{5}{2} = \mathbf{2.5}$.

2. $\hat{\mathbf{y}} = [2.5, 2.5]^\top$, $\mathbf{e} = [-0.5, 0.5]^\top$, $\|\mathbf{e}\|_2^2 = (-0.5)^2 + 0.5^2 = \mathbf{0.5}$.

3. Orthogonality: $\mathbf{x}\cdot\mathbf{e} = 1(-0.5) + 1(0.5) = \mathbf{0}$. At $\beta = 2$, $\hat{\mathbf{y}} = [2, 2]^\top$, $\mathbf{e} = [0, 1]^\top$, $\|\mathbf{e}\|_2^2 = 1.0 > 0.5$. </details>

## Lesson 2.3: Eigenvalues, SVD & PCA

**Watch:** [StatQuest: Principal Component Analysis (PCA), Step-by-Step](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DFgakZw6K1QQ) — *StatQuest with Josh Starmer (21:58)*

**ILO:** Interpret eigenvectors/singular values geometrically and explain how PCA compresses high-dimensional data.

### Companion Text Lesson

> **Bridge Note:** StatQuest builds crystal-clear geometric intuition for PCA without writing the formal matrix decompositions. Keep the three equations below alongside the video—they connect StatQuest's visual rotation directly to standard ML papers and `sklearn`/`numpy` code.

1. **Eigenvectors & Eigenvalues (**$A\mathbf{v} = \lambda \mathbf{v}$**):** Most vectors get knocked off their span when multiplied by a square matrix $A$. **Eigenvectors** $\mathbf{v}$ are the special directions that only get stretched or flipped by a scalar **eigenvalue** $\lambda$.

2. **Singular Value Decomposition (**$X = U \Sigma V^\top$**):** Eigendecomposition only works on square matrices, but datasets $X \in \mathbb{R}^{n \times d}$ are rectangular! **SVD** works on *any* matrix:

   * $V^\top$: orthogonal input directions (the **principal component axes**).

   * $\Sigma$: diagonal matrix of non-negative **singular values** $\sigma_1 \ge \sigma_2 \ge \dots \ge 0$.

   * $U$: orthogonal output coordinates.

3. **How PCA Connects Both:** Center $X$ (subtract column means). The principal components are the eigenvectors of the covariance matrix $\Sigma_{\text{cov}} = \frac{1}{n-1} X^\top X$, and the **variance explained** along PC $i$ is: 

   $$
   \lambda_i = \frac{\sigma_i^2}{n - 1}, \qquad \text{Variance Ratio}_i = \frac{\lambda_i}{\sum_j \lambda_j} = \frac{\sigma_i^2}{\sum_j \sigma_j^2}
   $$

    To compress $d$ dimensions to $k$, keep only the top $k$ columns of $V$: $Z = X V_k$.

> **Common Trap:** Singular values $\sigma_i$ are **not** variance—their **squares** ($\sigma_i^2$) are proportional to variance! If $\sigma_1 = 6$ and $\sigma_2 = 2$, PC1 keeps $\frac{6^2}{6^2 + 2^2} = \frac{36}{40} = 90\%$ of the variance, **not** $\frac{6}{6+2} = 75\%$.

### Quick Check Quiz

**Q1 (Exact Computation):** A centered 2D dataset has singular values $\sigma_1 = 3$ and $\sigma_2 = 1$. What percentage of total variance is retained if you compress it to 1D (PC1 only)?

<details> <summary>Answer & Explanation</summary>

$\frac{\sigma_1^2}{\sigma_1^2 + \sigma_2^2} = \frac{9}{9 + 1} = \mathbf{90\%}$. (*Trap:* $\frac{3}{3+1} = 75\%$ forgets to square the singular values.) </details>

**Q2 (Eigenvector Check):** For $A = \begin{bmatrix} 4 & 0 \\ 0 & -2 \end{bmatrix}$ and $\mathbf{v} = \begin{bmatrix} 0 \\ 5 \end{bmatrix}$, is $\mathbf{v}$ an eigenvector of $A$? If so, what is its eigenvalue $\lambda$?

* A) Yes, $\lambda = 4$

* B) Yes, $\lambda = -2$

* C) Yes, $\lambda = -10$

* D) No, direction changes

<details> <summary>Answer & Explanation</summary>

**Correct: B.** $A\mathbf{v} = \begin{bmatrix} 0 \\ -10 \end{bmatrix} = (-2)\begin{bmatrix} 0 \\ 5 \end{bmatrix}$, so $\lambda = -2$. Flipping a vector's sign still keeps it on the same line (span). </details>

**Q3 (Preprocessing Trap):** You run PCA on a housing dataset with `rooms` (range 1–6) and `price_usd` (range 100,000–900,000) without standardizing features first. What happens to PC1?

* A) Weights both features equally

* B) Aligns almost purely with price

* C) Drops price due to outliers

* D) Produces negative eigenvalues

<details> <summary>Answer & Explanation</summary>

**Correct: B.** PCA maximizes raw variance, so whichever feature has the largest numerical units dominates PC1 unless features are standardized to comparable scale. </details>

### Study Scratchpad Exercise

A 3D centered dataset has covariance eigenvalues $\lambda_1 = 12, \lambda_2 = 3, \lambda_3 = 1$.

1. Compute the variance explained (%) by PC1 alone, by PC1+PC2, and by PC3.

2. If you want to retain at least **90%** of the variance, how many principal components ($k$) must you keep?

3. Suppose the dataset had $n = 101$ samples. What are the three corresponding singular values $\sigma_1, \sigma_2, \sigma_3$? *(Hint:* $\lambda_i = \sigma_i^2 / (n - 1)$*.)*

**Self-Check Rubric:**

* \[ \] Computed exact percentages: $75\%, 18.75\%, 6.25\%$ (total $100\%$).

* \[ \] Chose $k = 2$ ($93.75\% \ge 90\%$).

* \[ \] Solved $\sigma_i = \sqrt{100 \lambda_i}$ correctly.

<details> <summary>Worked Model Solution</summary>

1. Total variance $= 12 + 3 + 1 = 16$.

   PC1: $\frac{12}{16} = \mathbf{75\%}$; PC2: $\frac{3}{16} = \mathbf{18.75\%}$; PC3: $\frac{1}{16} = \mathbf{6.25\%}$. Cumulative PC1+PC2 $= \mathbf{93.75\%}$.

2. Keep $k = 2$ components ($75\%$ is below $90\%$, while $93.75\%$ clears it).

3. Since $n - 1 = 100$, $\sigma_i = \sqrt{100\lambda_i} = 10\sqrt{\lambda_i}$:

   $\sigma_1 = 10\sqrt{12} \approx \mathbf{34.64}$, $\sigma_2 = 10\sqrt{3} \approx \mathbf{17.32}$, $\sigma_3 = 10\sqrt{1} = \mathbf{10.0}$. </details>

# Module 3: Calculus I — Gradients & Computation Graphs

## Lesson 3.1: Partial Derivatives

**Watch:** [Partial Derivatives and the Gradient of a Function](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DAXH9Xm6Rbfc) — *Professor Dave Explains (10:57)*

**ILO:** Compute partial derivatives of multivariable expressions and interpret them as sensitivity of loss to a single weight.

### Companion Text Lesson

> **Bridge Note:** Professor Dave uses pure calculus variables $f(x, y, z)$. In machine learning, the function is your **loss** $L$, and the variables are your **weights and biases** $(w_1, w_2, b)$—while the training data $(x, y)$ is treated as fixed constants during the backward pass!

A **partial derivative** $\frac{\partial L}{\partial w_1}$ answers one operational question: *"If I freeze every other parameter in the network and nudge* $w_1$ *up by a tiny amount* $\epsilon$*, how fast does the loss* $L$ *change?"*

**Concrete Single-Neuron Example:** Suppose a single neuron predicts $\hat{y} = w x + b$ with squared error loss $L(w, b) = (\hat{y} - y)^2 = (wx + b - y)^2$.

* Hold $b$ constant and differentiate with respect to $w$: 

  $$
  \frac{\partial L}{\partial w} = 2(wx + b - y) \cdot x
  $$

* Hold $w$ constant and differentiate with respect to $b$: 

  $$
  \frac{\partial L}{\partial b} = 2(wx + b - y) \cdot 1
  $$

Plug in $x = 3, y = 10, w = 2, b = 1$: then $\hat{y} = 7$, error $= -3$, so $\frac{\partial L}{\partial w} = 2(-3)(3) = -18$ and $\frac{\partial L}{\partial b} = 2(-3)(1) = -6$. Because both are negative, **increasing** $w$ or $b$ will **decrease** the loss—and nudging $w$ moves the loss $3\times$ faster than nudging $b$.

| Derivative Sign | Meaning for Loss $L$ | Gradient Descent Action | 
| ----- | ----- | ----- | 
| $\frac{\partial L}{\partial w} > 0$ | Increasing $w$ increases $L$ | Decrease $w$ | 
| $\frac{\partial L}{\partial w} < 0$ | Increasing $w$ decreases $L$ | Increase $w$ | 
| $\frac{\partial L}{\partial w} = 0$ | Local flat spot | No immediate update on $w$ | 

> **Common Trap:** Differentiating with respect to the **input** $x$ instead of the **weight** $w$. During standard training, your data $x$ is fixed and you compute $\frac{\partial L}{\partial w}$. (You only compute $\frac{\partial L}{\partial x}$ when passing gradients to an earlier layer—or crafting adversarial examples!)

### Quick Check Quiz

**Q1 (Exact Computation):** Let $L(w_1, w_2) = 3w_1^2 w_2 + 4w_2 - 5w_1$. Compute $\frac{\partial L}{\partial w_1}$ and $\frac{\partial L}{\partial w_2}$ at $(w_1, w_2) = (2, 1)$.

<details> <summary>Answer & Explanation</summary>

* $\frac{\partial L}{\partial w_1} = 6 w_1 w_2 - 5$. At $(2, 1)$: $6(2)(1) - 5 = \mathbf{7}$.

* $\frac{\partial L}{\partial w_2} = 3 w_1^2 + 4$. At $(2, 1)$: $3(4) + 4 = \mathbf{16}$.

* *Trap:* Differentiating $4w_2$ when taking $\partial / \partial w_1$ (it's constant with respect to $w_1$, so its derivative is $0$). </details>

**Q2 (Sensitivity Reading):** At the current step, $\frac{\partial L}{\partial w_1} = -12$ and $\frac{\partial L}{\partial w_2} = +2$. Which single tiny nudge reduces loss the most?

* A) Increase $w_1$ slightly

* B) Decrease $w_1$ slightly

* C) Increase $w_2$ slightly

* D) Decrease $w_2$ slightly

<details> <summary>Answer & Explanation</summary>

**Correct: A.** A negative partial derivative means increasing $w_1$ drops the loss, and $|-12| = 12$ is $6\times$ steeper than $|+2| = 2$. </details>

**Q3 (Sanity Check):** For $L(w, b) = (wx + b - y)^2$, if input feature $x = 0$, what is $\frac{\partial L}{\partial w}$?

* A) Always equals $2(b - y)$

* B) Always equals $0$

* C) Equals $-2y$

* D) Undefined due to zero input

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Since $\frac{\partial L}{\partial w} = 2(wx + b - y)\cdot x$, when $x = 0$, the weight $w$ is multiplied by zero and cannot affect the output or loss—so its gradient is $0$. </details>

### Study Scratchpad Exercise

Consider a 2-input linear neuron $\hat{y} = w_1 x_1 + w_2 x_2 + b$ with loss $L = \frac{1}{2}(\hat{y} - y)^2$.

1. Derive symbolic formulas for $\frac{\partial L}{\partial w_1}$, $\frac{\partial L}{\partial w_2}$, and $\frac{\partial L}{\partial b}$.

2. Evaluate all three derivatives for input $(x_1, x_2) = (2, -1)$, target $y = 5$, and current weights $w_1 = 1, w_2 = 2, b = 1$.

3. Verify $\frac{\partial L}{\partial w_1}$ using a finite-difference check: $\frac{L(w_1 + 0.01) - L(w_1)}{0.01}$.

**Self-Check Rubric:**

* \[ \] Derived clean expressions without the factor of 2 (canceled by $\frac{1}{2}$).

* \[ \] Computed exact values: $\hat{y} = 1$, error $= -4$, gradients $(-8, +4, -4)$.

* \[ \] Confirmed finite-difference approximation lands near $-8$.

<details> <summary>Worked Model Solution</summary>

1. $\frac{\partial L}{\partial w_1} = (\hat{y} - y) x_1$, $\quad \frac{\partial L}{\partial w_2} = (\hat{y} - y) x_2$, $\quad \frac{\partial L}{\partial b} = (\hat{y} - y)$.

2. $\hat{y} = 1(2) + 2(-1) + 1 = 1$. Error $\hat{y} - y = 1 - 5 = -4$.

   $\frac{\partial L}{\partial w_1} = (-4)(2) = \mathbf{-8}$, $\quad \frac{\partial L}{\partial w_2} = (-4)(-1) = \mathbf{+4}$, $\quad \frac{\partial L}{\partial b} = \mathbf{-4}$.

3. At $w_1 = 1$: $L(1) = \frac{1}{2}(-4)^2 = 8.0$. At $w_1 = 1.01$: $\hat{y} = 1.02$, $L(1.01) = \frac{1}{2}(-3.98)^2 = 7.9202$.

   $\frac{7.9202 - 8.0}{0.01} = \mathbf{-7.98} \approx -8$. </details>

## Lesson 3.2: Gradients & Jacobians

**Watch:** [Geometric Meaning of the Gradient Vector](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DQQPz3eXXgQI) — *Dr. Trefor Bazett (14:51)*

**ILO:** Construct a gradient vector $\nabla f$, explain why it points toward steepest ascent, and read a Jacobian matrix.

### Companion Text Lesson

> **Bridge Note:** Dr. Bazett covers scalar-output functions $f: \mathbb{R}^n \to \mathbb{R}$ (like a loss function) where derivatives pack into a **gradient vector** $\nabla f$. Inside a neural network, however, intermediate layers map vectors to vectors ($\mathbf{f}: \mathbb{R}^n \to \mathbb{R}^m$), which requires the **Jacobian matrix** below.

1. **The Gradient Vector (**$\mathbb{R}^n \to \mathbb{R}$**):** Stack all partial derivatives into one vector: 

   $$
   \nabla f(\mathbf{x}) = \begin{bmatrix} \frac{\partial f}{\partial x_1} \\ \vdots \\ \frac{\partial f}{\partial x_n} \end{bmatrix}
   $$

    The directional derivative along any unit direction $\mathbf{u}$ is $D_{\mathbf{u}} f = \nabla f \cdot \mathbf{u} = \|\nabla f\|_2 \cos\theta$. This is maximized when $\theta = 0$ (moving along $+\nabla f$, **steepest ascent**) and minimized when $\theta = 180^\circ$ (moving along $-\nabla f$, **steepest descent**).

2. **The Jacobian Matrix (**$\mathbb{R}^n \to \mathbb{R}^m$**):** When a layer outputs $m$ numbers from $n$ inputs, stack the gradient of each output as a row of an $m \times n$ matrix: 

   $$
   J = \begin{bmatrix} \frac{\partial f_1}{\partial x_1} & \cdots & \frac{\partial f_1}{\partial x_n} \\ \vdots & \ddots & \vdots \\ \frac{\partial f_m}{\partial x_1} & \cdots & \frac{\partial f_m}{\partial x_n} \end{bmatrix}, \qquad J_{ij} = \frac{\partial f_i}{\partial x_j}
   $$

    **Key ML Fact:** For a linear layer $\mathbf{f}(\mathbf{x}) = W\mathbf{x} + \mathbf{b}$, the Jacobian with respect to $\mathbf{x}$ is simply $J = W$! For an element-wise activation like ReLU, $J$ is a **diagonal** matrix (each output depends only on its own input).

> **Common Trap:** PyTorch does **not** materialize huge full $m \times n$ Jacobians during training (a $4096 \times 4096$ Jacobian per layer would blow up memory). Instead, reverse-mode autodiff computes **Vector-Jacobian Products (VJPs)** $\mathbf{v}^\top J$ directly on the fly.

### Quick Check Quiz

**Q1 (Exact Gradient & Direction):** Let $f(x, y) = x^2 + 3xy - y^2$. Compute $\nabla f(1, 2)$ and state the unnormalized vector pointing in the direction of **steepest descent**.

<details> <summary>Answer & Explanation</summary>

$\frac{\partial f}{\partial x} = 2x + 3y = 2(1) + 6 = 8$; $\frac{\partial f}{\partial y} = 3x - 2y = 3(1) - 4 = -1$.

So $\nabla f(1, 2) = \mathbf{[8, -1]^\top}$, and steepest descent is $-\nabla f(1, 2) = \mathbf{[-8, 1]^\top}$. </details>

**Q2 (Jacobian Shape):** A Softmax layer takes a 10-class logit vector $\mathbf{z} \in \mathbb{R}^{10}$ and outputs probabilities $\mathbf{p} \in \mathbb{R}^{10}$. What is the shape of its Jacobian $\frac{\partial \mathbf{p}}{\partial \mathbf{z}}$, and is it diagonal?

* A) $10 \times 1$, diagonal

* B) $10 \times 10$, diagonal

* C) $10 \times 10$, dense (non-diagonal)

* D) $1 \times 10$, dense (non-diagonal)

<details> <summary>Answer & Explanation</summary>

**Correct: C.** Mapping $\mathbb{R}^{10} \to \mathbb{R}^{10}$ has a $10 \times 10$ Jacobian. Because every Softmax probability $p_i$ depends on *all* logits through the shared denominator $\sum_k e^{z_k}$, off-diagonal entries $\frac{\partial p_i}{\partial z_j}$ ($i \neq j$) are non-zero. </details>

**Q3 (Level Curve Check):** You move a tiny step in a direction $\mathbf{u}$ perpendicular to $\nabla L$ ($\nabla L \cdot \mathbf{u} = 0$). To first order, how much does the loss $L$ change?

* A) Drops at maximum rate

* B) Rises at maximum rate

* C) Stays unchanged (zero)

* D) Oscillates in sign

<details> <summary>Answer & Explanation</summary>

**Correct: C.** $D_{\mathbf{u}} L = \nabla L \cdot \mathbf{u} = 0$: moving perpendicular to the gradient traces along a level contour of constant loss. </details>

### Study Scratchpad Exercise

Consider the vector-valued layer $\mathbf{f}(x_1, x_2) = \begin{bmatrix} x_1^2 + 2x_2 \\ 3x_1 x_2 \\ x_2 - x_1 \end{bmatrix}$ mapping $\mathbb{R}^2 \to \mathbb{R}^3$.

1. Write the full $3 \times 2$ Jacobian matrix $J(x_1, x_2)$.

2. Evaluate $J$ at $(x_1, x_2) = (2, 1)$.

3. Suppose an upstream loss sends back gradient vector $\mathbf{v} = [1, 0, -2]^\top$ (meaning $\frac{\partial L}{\partial \mathbf{f}} = \mathbf{v}$). Compute the Vector-Jacobian Product $\mathbf{v}^\top J$ to get $[\frac{\partial L}{\partial x_1}, \frac{\partial L}{\partial x_2}]$.

**Self-Check Rubric:**

* \[ \] Constructed a $3 \times 2$ matrix with rows matching $f_1, f_2, f_3$.

* \[ \] Evaluated $J(2, 1)$ accurately.

* \[ \] Computed VJP $\mathbf{v}^\top J = [6, 0]$.

<details> <summary>Worked Model Solution</summary>

1. $J(x_1, x_2) = \begin{bmatrix} 2x_1 & 2 \\ 3x_2 & 3x_1 \\ -1 & 1 \end{bmatrix}$.

2. At $(2, 1)$: $J(2, 1) = \begin{bmatrix} 4 & 2 \\ 3 & 6 \\ -1 & 1 \end{bmatrix}$.

3. $\mathbf{v}^\top J = \begin{bmatrix} 1 & 0 & -2 \end{bmatrix} \begin{bmatrix} 4 & 2 \\ 3 & 6 \\ -1 & 1 \end{bmatrix} = \mathbf{\begin{bmatrix} 6 & 0 \end{bmatrix}}$. </details>

## Lesson 3.3: Chain Rule & Computation Graphs

**Watch:** [Neural Networks 6: Computation Graphs & Backward Differentiation](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DhM74RH82LyI) — *From Languages to Information / Stanford CS124 (10:31)*

**ILO:** Draw a computation graph for a composite function and propagate local derivatives backward from output to inputs.

### Companion Text Lesson

> **Bridge Note:** The Stanford CS124 lecture traces a clean tree-shaped graph where each node feeds only one downstream node. In real networks (ResNets, multi-head attention, shared embeddings), a variable often **branches** into two or more paths—remember the **Fan-Out Rule** below!

Every deep learning framework (PyTorch `autograd`, JAX) executes the exact same 2-pass algorithm on a **computation graph**:

1. **Forward Pass (Left → Right):** Compute and cache each node's value.

2. **Backward Pass (Right → Left):** Start at the loss with $\frac{\partial L}{\partial L} = 1$. At every node, multiply the incoming **upstream gradient** by the node's **local derivative**: 

   $$
   \text{downstream grad} = \text{upstream grad} \times \text{local derivative}
   $$

| Operation Node | Forward $z$ | Local Derivative(s) | Intuitive Role in Backprop | 
| ----- | ----- | ----- | ----- | 
| **Add** | $a + b$ | $\frac{\partial z}{\partial a} = 1,\; \frac{\partial z}{\partial b} = 1$ | **Distributor:** passes upstream grad unchanged to both inputs | 
| **Multiply** | $a \cdot b$ | $\frac{\partial z}{\partial a} = b,\; \frac{\partial z}{\partial b} = a$ | **Swapper:** multiplies upstream grad by the *other* input's forward value | 
| **Max / ReLU** | $\max(0, a)$ | $1$ if $a > 0$, else $0$ | **Router / Gate:** passes grad through if active, kills it if $\le 0$ | 
| **Branch (Fan-out)** | $a \to (p_1, p_2)$ | Sum of paths | **Accumulator:** $\frac{\partial L}{\partial a} = \frac{\partial L}{\partial p_1}\frac{\partial p_1}{\partial a} + \frac{\partial L}{\partial p_2}\frac{\partial p_2}{\partial a}$ | 

> **Common Trap:** Forgetting to **add** gradients when a variable is used twice! For $f(x) = x \cdot x = x^2$, $x$ branches into both inputs of the multiply gate: each branch receives $x$, and summing them gives $x + x = 2x$. This is also why residual connections (`y = x + F(x)`) create a gradient highway: the `+` gate sends the upstream gradient straight back to `x` undisturbed!

### Quick Check Quiz

**Q1 (Gate Rule):** At a multiply node $z = a \cdot b$ with forward values $a = 4, b = -3$, the upstream gradient is $\frac{\partial L}{\partial z} = 5$. What are $\frac{\partial L}{\partial a}$ and $\frac{\partial L}{\partial b}$?

<details> <summary>Answer & Explanation</summary>

* $\frac{\partial L}{\partial a} = 5 \times b = 5(-3) = \mathbf{-15}$

* $\frac{\partial L}{\partial b} = 5 \times a = 5(4) = \mathbf{20}$

* *Trap:* Multiplying by the node's *own* value instead of the *other* branch's value. </details>

**Q2 (Fan-Out Bug):** A variable $x$ feeds into two branches: $p = 3x$ and $q = x + 2$, which then combine as $L = p \cdot q$. At $x = 2$, what is $\frac{\partial L}{\partial x}$?

* A) 12

* B) 16

* C) 18

* D) 24

<details> <summary>Answer & Explanation</summary>

**Correct: C (18).** Forward: $p = 6, q = 4, L = 24$. Backward: $\frac{\partial L}{\partial p} = 4 \implies \text{branch}_1 = 4(3) = 12$; $\frac{\partial L}{\partial q} = 6 \implies \text{branch}_2 = 6(1) = 6$. Sum: $12 + 6 = \mathbf{18}$. (Check directly: $L = 3x^2 + 6x \implies L'(2) = 12 + 6 = 18$.) </details>

**Q3 (Memory Reason):** Why does PyTorch use much more GPU memory during training than during inference (`torch.no_grad()`)?

* A) Weights are stored in float64

* B) Forward activations must be cached

* C) Loss functions allocate extra layers

* D) Gradients double the batch size

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Because local derivatives (like multiply's $a, b$ or sigmoid's $\sigma(z)$) depend on the forward values, autograd must save intermediate activations until the backward pass finishes. </details>

### Study Scratchpad Exercise

Draw the computation graph for $L = \max(0, (a \cdot b + c))$ with $a = -2, b = 3, c = 10$:

1. Label every node's **forward value** ($d = a \cdot b$, $e = d + c$, $L = \text{ReLU}(e)$).

2. Propagate gradients backward to find $\frac{\partial L}{\partial e}$, $\frac{\partial L}{\partial d}$, $\frac{\partial L}{\partial c}$, $\frac{\partial L}{\partial a}$, and $\frac{\partial L}{\partial b}$.

3. Repeat step 2 if $c = 4$ instead of $10$, and explain what happened to all parameter gradients.

**Self-Check Rubric:**

* \[ \] Forward values for $c=10$: $d = -6, e = 4, L = 4$.

* \[ \] Backward gradients for $c=10$: $\partial L/\partial e = 1, \partial L/\partial d = 1, \partial L/\partial c = 1, \partial L/\partial a = 3, \partial L/\partial b = -2$.

* \[ \] Noted that at $c=4$, $e = -2 < 0$, so ReLU zeroes out every upstream gradient ("dying ReLU").

<details> <summary>Worked Model Solution</summary>

1. **Forward (**$c = 10$**):** $d = (-2)(3) = -6$; $e = -6 + 10 = 4$; $L = \max(0, 4) = 4$.

2. **Backward (**$c = 10$**):** $\frac{\partial L}{\partial L} = 1 \to \frac{\partial L}{\partial e} = 1$ (since $4 > 0$) $\to \frac{\partial L}{\partial d} = 1, \frac{\partial L}{\partial c} = 1 \to \frac{\partial L}{\partial a} = 1 \cdot b = \mathbf{3}$, $\frac{\partial L}{\partial b} = 1 \cdot a = \mathbf{-2}$.

3. **At** $c = 4$**:** $e = -6 + 4 = -2 < 0$, so $L = 0$ and the ReLU local derivative is $0$. Every downstream gradient ($\partial L/\partial a, \partial L/\partial b, \partial L/\partial c$) becomes $0$—the neuron stops learning. </details>

# Module 4: Calculus II — Backpropagation & Optimization

## Lesson 4.1: Backpropagation by Hand

**Watch:** [Backpropagation calculus | Deep Learning Chapter 4](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DtIeHLnjs5U8) — *3Blue1Brown (10:18)*

**ILO:** Derive exact weight and bias gradients for a 2-layer network with ReLU/sigmoid and verify via finite differences.

### Companion Text Lesson

> **Bridge Note:** 3Blue1Brown keeps the activation derivative abstract as $\sigma'(z)$. Below are the exact plug-in formulas for the two classic activations plus a complete numerical 2-layer backward pass so you can verify your own hand calculations.

**Activation Derivatives Cheat Sheet:**

| Activation | Forward $a(z)$ | Derivative $a'(z)$ | Key Behavior | 
| ----- | ----- | ----- | ----- | 
| **Sigmoid** | $\frac{1}{1 + e^{-z}}$ | $a(z)\bigl(1 - a(z)\bigr)$ | Max slope is $0.25$ (at $z=0$); shrinks near $\pm\infty$ | 
| **ReLU** | $\max(0, z)$ | $1$ if $z > 0$, else $0$ | Preserves gradient ($1$) when active; kills it when $\le 0$ | 
| **Tanh** | $\frac{e^z - e^{-z}}{e^z + e^{-z}}$ | $1 - a(z)^2$ | Zero-centered; max slope is $1.0$ (at $z=0$) | 

**Complete 2-Layer Worked Example:**

Network: $z_1 = w_1 x + b_1 \to a_1 = \text{ReLU}(z_1) \to \hat{y} = w_2 a_1 + b_2 \to L = (\hat{y} - y)^2$.

Values: $x = 2,\; w_1 = 0.5,\; b_1 = 0,\; w_2 = 1.5,\; b_2 = -0.5,\; y = 2$.

* **Forward:** $z_1 = 0.5(2) + 0 = 1.0 \implies a_1 = 1.0 \implies \hat{y} = 1.5(1.0) - 0.5 = 1.0 \implies L = (1.0 - 2.0)^2 = 1.0$.

* **Backward:**

  1. $\frac{\partial L}{\partial \hat{y}} = 2(\hat{y} - y) = 2(-1) = \mathbf{-2}$.

  2. $\frac{\partial L}{\partial w_2} = (-2) \cdot a_1 = \mathbf{-2}$, $\quad \frac{\partial L}{\partial b_2} = \mathbf{-2}$.

  3. $\frac{\partial L}{\partial a_1} = (-2) \cdot w_2 = (-2)(1.5) = \mathbf{-3}$.

  4. $\frac{\partial L}{\partial z_1} = (-3) \cdot \text{ReLU}'(1.0) = (-3)(1) = \mathbf{-3}$.

  5. $\frac{\partial L}{\partial w_1} = (-3) \cdot x = (-3)(2) = \mathbf{-6}$, $\quad \frac{\partial L}{\partial b_1} = \mathbf{-3}$.

> **Common Trap (Gradient Checking):** Whenever you implement a custom backward pass, test it with **centered finite differences**: $\frac{L(w + \epsilon) - L(w - \epsilon)}{2\epsilon}$ (with $\epsilon = 10^{-5}$). If your analytical gradient doesn't match to 6+ decimal places, there is a bug in your chain rule.

### Quick Check Quiz

**Q1 (Sigmoid Derivative):** A sigmoid neuron outputs activation $a = \sigma(z) = 0.5$. What is $\sigma'(z)$?

<details> <summary>Answer & Explanation</summary>

$\sigma'(z) = a(1 - a) = 0.5(1 - 0.5) = \mathbf{0.25}$ (its maximum possible derivative). </details>

**Q2 (Weight-Zero Symmetry Trap):** You initialize every weight and bias in a 2-layer MLP to `0.0`. What happens during backpropagation?

* A) Gradients explode to infinity

* B) All hidden neurons stay identical

* C) Loss immediately hits zero

* D) ReLU outputs become negative

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Zero initialization makes every hidden neuron compute the exact same activation and receive the exact same gradient—they never break symmetry and act like a single neuron. </details>

**Q3 (Sign Check):** In the worked example above, $\frac{\partial L}{\partial w_1} = -6$. If you run one gradient descent step with learning rate $\eta = 0.1$, what is the new value of $w_1$?

* A) $-0.1$

* B) $+0.44$

* C) $+1.1$

* D) $+6.5$

<details> <summary>Answer & Explanation</summary>

**Correct: C (**$+1.1$**).** $w_1^{\text{new}} = w_1 - \eta \frac{\partial L}{\partial w_1} = 0.5 - 0.1(-6) = 0.5 + 0.6 = \mathbf{1.1}$. (*Trap:* forgetting the minus sign in gradient descent gives $0.5 - 0.6 = -0.1$.) </details>

### Study Scratchpad Exercise

Take a 2-input, 1-hidden-neuron network: 

$$
z_1 = w_1 x_1 + w_2 x_2 + b_1, \quad a_1 = \text{ReLU}(z_1), \quad \hat{y} = w_3 a_1 + b_2, \quad L = \frac{1}{2}(\hat{y} - y)^2
$$

 Given $x_1 = 1, x_2 = -2, y = 3$ and weights $w_1 = 2, w_2 = -1, b_1 = -1, w_3 = 2, b_2 = 0$:

1. Compute the forward pass ($z_1, a_1, \hat{y}, L$).

2. Compute all five parameter gradients ($\partial L / \partial w_3, b_2, w_1, w_2, b_1$) by hand.

3. Verify $\frac{\partial L}{\partial w_1}$ using centered finite differences with $\epsilon = 0.1$.

**Self-Check Rubric:**

* \[ \] Forward pass: $z_1 = 3, a_1 = 3, \hat{y} = 6, L = 4.5$.

* \[ \] Backward pass: $\partial L/\partial w_3 = 9, \partial L/\partial b_2 = 3, \partial L/\partial w_1 = 6, \partial L/\partial w_2 = -12, \partial L/\partial b_1 = 6$.

* \[ \] Centered finite difference matches $6.0$ cleanly.

<details> <summary>Worked Model Solution</summary>

1. **Forward:** $z_1 = 2(1) + (-1)(-2) - 1 = 3$; $a_1 = 3$; $\hat{y} = 2(3) + 0 = 6$; $L = \frac{1}{2}(6 - 3)^2 = \mathbf{4.5}$.

2. **Backward:** $\frac{\partial L}{\partial \hat{y}} = 6 - 3 = 3$.

   * $\frac{\partial L}{\partial w_3} = 3 \cdot a_1 = \mathbf{9}$, $\quad \frac{\partial L}{\partial b_2} = \mathbf{3}$.

   * $\frac{\partial L}{\partial a_1} = 3 \cdot w_3 = 6 \implies \frac{\partial L}{\partial z_1} = 6 \cdot 1 = 6$.

   * $\frac{\partial L}{\partial w_1} = 6(1) = \mathbf{6}$, $\quad \frac{\partial L}{\partial w_2} = 6(-2) = \mathbf{-12}$, $\quad \frac{\partial L}{\partial b_1} = \mathbf{6}$.

3. **Finite difference (**$\epsilon = 0.1$**):**

   $w_1 = 2.1 \implies z_1 = 3.1, \hat{y} = 6.2, L = \frac{1}{2}(3.2)^2 = 5.12$.

   $w_1 = 1.9 \implies z_1 = 2.9, \hat{y} = 5.8, L = \frac{1}{2}(2.8)^2 = 3.92$.

   $\frac{5.12 - 3.92}{0.2} = \frac{1.20}{0.2} = \mathbf{6.0}$ (exact!). </details>

## Lesson 4.2: Gradient Descent & Loss Landscapes

**Watch:** [The Misconception that Almost Stopped AI](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DNrO20Jb-hy0) — *Welch Labs (22:57; core math `3:01–21:23`)*

**ILO:** Trace parameter updates $\theta \leftarrow \theta - \eta \nabla L$ and predict how learning rate and curvature affect convergence.

### Companion Text Lesson

> **Bridge Note:** Welch Labs visualizes real billion-parameter loss landscapes and explains why saddle points outnumber local minima in high dimensions. To predict *how* a learning rate $\eta$ behaves mathematically, trace the classic 2D ill-conditioned valley below.

Consider a simple narrow canyon (an **ill-conditioned quadratic**): 

$$
L(w_1, w_2) = w_1^2 + 10 w_2^2, \qquad \nabla L = \begin{bmatrix} 2w_1 \\ 20w_2 \end{bmatrix}
$$

 Notice the curvature (second derivative / Hessian diagonal) is $2$ along $w_1$ and $20$ along $w_2$ (a $10\times$ steeper wall!). Under gradient descent $w \leftarrow w - \eta \nabla L$:

* Along $w_1$: $w_1^{\text{new}} = (1 - 2\eta) w_1$

* Along $w_2$: $w_2^{\text{new}} = (1 - 20\eta) w_2$

Look at what happens at three learning rates starting from $(w_1, w_2) = (1, 1)$:

| Learning Rate $\eta$ | Multiplier on $w_1$ ($1 - 2\eta$) | Multiplier on $w_2$ ($1 - 20\eta$) | Observed Training Behavior | 
| ----- | ----- | ----- | ----- | 
| $\eta = 0.005$ | $0.99$ | $0.90$ | **Crawls:** $w_2$ converges, $w_1$ barely moves | 
| $\eta = 0.09$ | $0.82$ | $-0.80$ | **Zigzags:** $w_2$ flips sign back and forth across the valley | 
| $\eta = 0.11$ | $0.78$ | $-1.20$ | **Diverges:** \$ | 

**Stability Rule:** For a direction with curvature $\lambda$, gradient descent diverges whenever $\eta > \frac{2}{\lambda}$. The steepest direction sets the global speed limit!

> **Common Trap:** Assuming a flat loss curve ($\nabla L \approx \mathbf{0}$) means you hit a bad local minimum. In $N$-dimensional space, a true local minimum requires *all* $N$ curvature directions to curve upward (probability $(1/2)^N \approx 0$). Almost all stationary points in deep networks are **saddle points**—curved up in some directions and down in others—which mini-batch noise helps escape.

### Quick Check Quiz

**Q1 (Exact Stability Limit):** For $L(w) = 5w^2$ (so $L'(w) = 10w$ and curvature $L''(w) = 10$), what is the maximum learning rate $\eta$ before gradient descent diverges?

<details> <summary>Answer & Explanation</summary>

Update is $w^{\text{new}} = (1 - 10\eta)w$. Divergence occurs when $|1 - 10\eta| > 1$, i.e. $10\eta > 2 \implies \eta > \mathbf{0.2}$. At $\eta = 0.2$, $w$ bounces forever between $+w_0$ and $-w_0$. </details>

**Q2 (Loss Curve Triage):** Your training loss drops sharply for 5 steps, then jumps to `1e4`, `1e9`, `NaN`. What is the first parameter to adjust?

* A) Increase the learning rate

* B) Decrease the learning rate

* C) Add more hidden layers

* D) Remove the bias terms

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Overshooting $\eta > 2/\lambda_{\max}$ causes exponential oscillation and overflow (`NaN`). Cutting $\eta$ (e.g., by $3\times$–$10\times$) stabilizes descent immediately. </details>

**Q3 (High-Dimensional Geometry):** In a 10-million-parameter neural network, a point where $\nabla L = \mathbf{0}$ is overwhelmingly likely to be a:

* A) Global minimum

* B) Strict local minimum

* C) Saddle point

* D) Global maximum

<details> <summary>Answer & Explanation</summary>

**Correct: C.** Requiring all 10 million Hessian eigenvalues to have the same sign is vanishingly rare; almost all critical points have mixed positive and negative curvatures (saddle points). </details>

### Study Scratchpad Exercise

Trace 2 steps of gradient descent on $L(w_1, w_2) = w_1^2 + 10 w_2^2$ starting at $(w_1, w_2) = (1, 1)$ with $\eta = 0.08$:

1. Compute $(w_1, w_2)$ and $L$ at step 0, step 1, and step 2.

2. Explain why $w_2$ changed sign at step 1 while $w_1$ stayed positive.

3. Diagnose these 3 loss curves in one line each: (a) smooth tiny drop from 2.30 to 2.28 over 50 epochs; (b) loss bounces 1.2 → 1.8 → 1.3 → 1.9 without dropping; (c) loss hits `NaN` at epoch 2.

**Self-Check Rubric:**

* \[ \] Step 1: $(0.84, -0.60)$, $L = 4.3056$; Step 2: $(0.7056, +0.36)$, $L = 1.7939$.

* \[ \] Explained $1 - 20(0.08) = -0.60$ overshoots zero along the steep $w_2$ axis.

* \[ \] Correctly diagnosed (a) $\eta$ too small, (b) $\eta$ slightly too large / oscillating in canyon, (c) $\eta$ above stability threshold (diverging).

<details> <summary>Worked Model Solution</summary>

1. * **Step 0:** $(1, 1)$, $L = 1 + 10 = \mathbf{11.0}$.

   * **Step 1:** $w_1 = 1 - 0.08(2) = \mathbf{0.84}$; $w_2 = 1 - 0.08(20) = \mathbf{-0.60}$; $L = 0.84^2 + 10(-0.6)^2 = 0.7056 + 3.6 = \mathbf{4.3056}$.

   * **Step 2:** $w_1 = 0.84(0.84) = \mathbf{0.7056}$; $w_2 = (-0.60)(-0.60) = \mathbf{+0.36}$; $L = 0.4979 + 1.296 = \mathbf{1.7939}$.

2. Because $20\eta = 1.6 > 1$, the update jumps past $w_2 = 0$ to the opposite canyon wall, whereas $2\eta = 0.16 < 1$ moves gently along $w_1$.

3. (a) Learning rate too low; (b) learning rate slightly too high (zigzagging across steep walls); (c) learning rate above $2/\lambda_{\max}$ causing divergence. </details>

## Lesson 4.3: Momentum, Adam & Gradient Flow

**Watch:** [Optimization for Deep Learning (Momentum, RMSprop, AdaGrad, Adam)](https://www.youtube.com/watch?v=NE88eqLngkg) — *DeepBean (15:52)*

**ILO:** Compare SGD, Momentum, and Adam, and explain how activations and weight scale cause vanishing/exploding gradients.

### Companion Text Lesson

> **Bridge Note:** DeepBean nails adaptive optimizers cleanly (SGD, Momentum, RMSprop, Adam) but doesn't cover **gradient flow across deep layers**. Read the second half of this lesson closely—it explains why deep networks fail to train even *with* Adam if activations or weight scales are wrong.

**1. Optimizer Cheat Sheet:**

| Optimizer | Core Mechanism | What Problem It Solves | 
| ----- | ----- | ----- | 
| **SGD** | $\theta \leftarrow \theta - \eta g_t$ | Baseline; struggles in narrow valleys and noisy mini-batches | 
| **Momentum** | $v_t = \beta v_{t-1} + g_t$ | Cancels zigzagging oscillations; accelerates along consistent slopes | 
| **RMSprop** | Divides $g_t$ by $\sqrt{\text{EMA}(g_t^2) + \epsilon}$ | Gives each parameter its own adaptive step size | 
| **Adam** | Momentum ($m_t$) + RMSprop ($v_t$) + bias correction | Fast default convergence; bias correction fixes cold-start shrinkage at $t=1$ | 

**2. Vanishing & Exploding Gradients Across Depth:**

By the chain rule, the gradient reaching layer 1 of an $L$-layer network multiplies $L$ weight matrices and $L$ activation derivatives together: 

$$
\frac{\partial \text{Loss}}{\partial \mathbf{h}_1} \propto \prod_{\ell=1}^{L} W_\ell^\top \, a'(z_\ell)
$$

* **Vanishing gradients:** Sigmoid's maximum derivative is $0.25$. Across just **5 layers** (even with $w = 1$), the gradient shrinks by $(0.25)^5 \approx \mathbf{0.00098}$ (a $1{,}000\times$ collapse!). Early layers barely update.

* **Exploding gradients:** If typical weight magnitude is $w = 2$ with ReLU ($a' = 1$), across 20 layers the gradient grows by $2^{20} \approx \mathbf{1{,}048{,}576}\times \to \text{NaN}$.

* **The 3 Standard Fixes:** (1) **ReLU / GELU** (slope $\approx 1$ on active region), (2) **Xavier / He Initialization** (scaling initial weights by $\sqrt{1/n_{\text{in}}}$ or $\sqrt{2/n_{\text{in}}}$ so variance stays $\approx 1$ across layers), and (3) **Residual connections** (`x + F(x)`) + **LayerNorm**.

> **Common Trap:** Thinking Adam fixes vanishing gradients. Adam normalizes *relative* step size, but if gradients underflow to `0.0` (e.g., saturated sigmoids or dead ReLUs), $0 / \epsilon = 0$—no optimizer can learn from a zero gradient.

### Quick Check Quiz

**Q1 (Exact Decay Check):** A 6-layer network uses sigmoid activations and scalar weights $w = 1$ at every layer, with every neuron at $z = 0$ (where $\sigma'(0) = 0.25$). By what factor does the gradient shrink from layer 6 to layer 1?

<details> <summary>Answer & Explanation</summary>

$(0.25)^6 = \frac{1}{4^6} = \frac{1}{4096} \approx \mathbf{0.000244}$ (nearly a $4{,}100\times$ reduction—and that's at sigmoid's *best-case* slope!). </details>

**Q2 (Adam Mechanics):** Why does Adam include bias correction ($\hat{m}_t = \frac{m_t}{1 - \beta_1^t}$, $\hat{v}_t = \frac{v_t}{1 - \beta_2^t}$)?

* A) Prevents division by zero forever

* B) Fixes zero-initialized early averages

* C) Replaces weight decay regularization

* D) Forces gradients to stay positive

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Because $m_0 = 0$ and $v_0 = 0$ with $\beta_1 = 0.9, \beta_2 = 0.999$, the first few moving averages are heavily biased toward $0$. Dividing by $1 - \beta^t$ corrects this startup bias and fades to $1$ as $t$ grows. </details>

**Q3 (Initialization Logic):** He initialization sets initial weights for a ReLU layer of input width $n_{\text{in}}$ to variance $\frac{2}{n_{\text{in}}}$ instead of $\frac{1}{n_{\text{in}}}$. Why the factor of 2?

* A) ReLU doubles positive outputs

* B) ReLU zeroes half the activations

* C) Momentum uses two past steps

* D) Backprop runs twice per batch

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Because ReLU zeroes out roughly half of its inputs (all negative values), it cuts signal variance in half; multiplying weight variance by 2 restores unit variance across layers. </details>

### Study Scratchpad Exercise

Compare gradient flow across a **5-layer** scalar chain ($h_\ell = a(w \cdot h_{\ell-1})$) with $w = 1.0$:

1. Compute the total gradient multiplier $\prod_{\ell=1}^{5} w \cdot a'(z_\ell)$ in three cases:

   * **Case A:** Sigmoid at $z = 0$ ($\sigma'(0) = 0.25$)

   * **Case B:** Saturated sigmoid at $z = 4$ ($\sigma'(4) \approx 0.0177$)

   * **Case C:** Active ReLU at $z = 1$ ($\text{ReLU}'(1) = 1$)

2. Now keep active ReLU (Case C), but change every weight from $w = 1.0$ to $w = 2.0$ across 10 layers. Compute the multiplier and name the phenomenon.

3. In 2 sentences, explain how He initialization and residual connections (`y = x + F(x)`) protect deep networks from both failure modes.

**Self-Check Rubric:**

* \[ \] Computed exact multipliers: Case A $\approx 0.000977$, Case B $\approx 1.74 \times 10^{-9}$, Case C $= 1.0$.

* \[ \] Computed $2^{10} = 1{,}024$ and identified exploding gradients.

* \[ \] Explained both variance-preserving weight scaling and the additive `+1` gradient highway.

<details> <summary>Worked Model Solution</summary>

1. * **Case A:** $(0.25)^5 = \mathbf{0.000977}$.

   * **Case B:** $(0.0177)^5 \approx \mathbf{1.74 \times 10^{-9}}$ (effectively dead).

   * **Case C:** $1^5 = \mathbf{1.0}$ (perfect preservation).

2. $2^{10} = \mathbf{1{,}024}$ (**exploding gradients**—at 30 layers, $2^{30} > 10^9$).

3. He initialization scales weights by $\sqrt{2/n_{\text{in}}}$ so activation and gradient variances stay near $1$ rather than shrinking or blowing up exponentially. Residual connections add an identity path (`+ x`), giving every layer a direct `1 + ∂F/∂x` gradient highway back to early layers. </details>

# Module 5: Probability for Machine Learning

## Lesson 5.1: Expectation, Variance & Covariance

**Watch:** [Covariance, Clearly Explained!!!](https://www.youtube.com/watch?v=qtaqvPAeEJY) — *StatQuest with Josh Starmer (22:23)*

**ILO:** Compute mean, variance, and covariance, and explain why normalization (`StandardScaler`, `LayerNorm`) stabilizes training.

### Companion Text Lesson

> **Bridge Note:** StatQuest explains variance and covariance visually on 2D scatter plots. In neural networks, those exact statistics govern why unnormalized inputs create elongated loss canyons (Lesson 4.2) and why modern Transformers apply **LayerNorm** at every block.

Given a sample of values $x_1, \dots, x_n$:

* **Expectation / Mean (**$\mu$**):** $\mathbb{E}[X] = \frac{1}{n}\sum_i x_i$ (center of mass).

* **Variance (**$\sigma^2$**):** $\text{Var}(X) = \mathbb{E}[(X - \mu)^2] = \mathbb{E}[X^2] - (\mathbb{E}[X])^2$ (average squared spread; sample variance divides by $n-1$).

* **Scaling Law (Crucial for ML!):** 

  $$
  \text{Var}(aX + b) = a^2 \text{Var}(X)
  $$

   Shifting by $b$ does **not** change variance, but scaling inputs by $10\times$ multiplies variance by $100\times$!

* **Variance of Independent Sums (Previews Attention!):** If $X_1, \dots, X_d$ are independent with mean $0$ and variance $1$, then $\text{Var}\!\left(\sum_{i=1}^d X_i\right) = d$ (standard deviation $\sqrt{d}$). That is why dot products grow like $\sqrt{d_k}$ in Transformers!

| Normalization | Computed Across | Formula | Where It's Used | 
| ----- | ----- | ----- | ----- | 
| **StandardScaler** | Each feature column across dataset | $\frac{x - \mu_{\text{feat}}}{\sigma_{\text{feat}}}$ | Tabular ML, PCA, linear models | 
| **BatchNorm** | Each channel across the mini-batch | $\gamma\frac{x - \mu_{\text{batch}}}{\sqrt{\sigma^2_{\text{batch}} + \epsilon}} + \beta$ | CNNs (vision) | 
| **LayerNorm** | All features of a **single token/sample** | $\gamma\frac{x - \mu_{\text{token}}}{\sqrt{\sigma^2_{\text{token}} + \epsilon}} + \beta$ | Transformers / LLMs (works at batch size 1!) | 

> **Common Trap:** Confusing **zero covariance** with **independence**. If $X \in \{-1, 0, 1\}$ and $Y = X^2$, then $Y$ is 100% determined by $X$, yet $\text{Cov}(X, Y) = 0$ because covariance only detects *linear* relationships.

### Quick Check Quiz

**Q1 (Scaling Law):** A feature $X$ has mean $2$ and variance $4$. You create $Z = 5X + 10$. What are $\mathbb{E}[Z]$ and $\text{Var}(Z)$?

<details> <summary>Answer & Explanation</summary>

* $\mathbb{E}[Z] = 5(2) + 10 = \mathbf{20}$

* $\text{Var}(Z) = 5^2 \cdot 4 = 25 \times 4 = \mathbf{100}$

* *Trap:* Multiplying variance by $5$ instead of $5^2$ (giving $20$), or adding $10$ to variance. </details>

**Q2 (Architecture Choice):** Why do Transformers use **LayerNorm** instead of **BatchNorm**?

* A) LayerNorm skips square roots

* B) LayerNorm works with variable lengths

* C) BatchNorm cannot compute means

* D) LayerNorm removes all parameters

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Language sequences have varying lengths and often run inference at batch size 1; LayerNorm normalizes across each token's own feature vector, completely independent of other items in the batch. </details>

**Q3 (Covariance Sign):** As feature $X$ increases, feature $Y$ consistently decreases along a straight line. What is true about $\text{Cov}(X, Y)$?

* A) Strictly negative

* B) Always equals $-1$

* C) Equal to zero

* D) Strictly positive

<details> <summary>Answer & Explanation</summary>

**Correct: A.** Negative slope gives negative covariance; *correlation* (not raw covariance) is bounded to $[-1, 1]$. </details>

### Study Scratchpad Exercise

Given 3 data points for $(X, Y)$: $(1, 2),\; (2, 4),\; (3, 6)$:

1. Compute the sample mean $\bar{x}, \bar{y}$, sample variances $s_x^2, s_y^2$ (dividing by $n-1 = 2$), and sample covariance $\text{Cov}(X, Y)$.

2. Suppose you multiply every value of $X$ by $10$ (so $X' = [10, 20, 30]$). Without recomputing from scratch, state the new variance $s_{x'}^2$ and new covariance $\text{Cov}(X', Y)$.

3. In 2 sentences, explain how scaling one input feature by $10\times$ affects dot products and why `StandardScaler` / `LayerNorm` prevents unstable gradients.

**Self-Check Rubric:**

* \[ \] Computed $\bar{x} = 2, \bar{y} = 4, s_x^2 = 1, s_y^2 = 4, \text{Cov}(X, Y) = 2$.

* \[ \] Applied scaling laws: $s_{x'}^2 = 100$ and $\text{Cov}(X', Y) = 20$.

* \[ \] Connected large unnormalized variance to elongated loss valleys / saturated activations.

<details> <summary>Worked Model Solution</summary>

1. $\bar{x} = \mathbf{2}$, $\bar{y} = \mathbf{4}$. Deviations: $x - \bar{x} = [-1, 0, 1]$, $y - \bar{y} = [-2, 0, 2]$.

   $s_x^2 = \frac{1 + 0 + 1}{2} = \mathbf{1}$, $\quad s_y^2 = \frac{4 + 0 + 4}{2} = \mathbf{4}$, $\quad \text{Cov}(X, Y) = \frac{(-1)(-2) + 0 + (1)(2)}{2} = \mathbf{2}$.

2. $s_{x'}^2 = 10^2 (1) = \mathbf{100}$; $\text{Cov}(10X, Y) = 10 \cdot \text{Cov}(X, Y) = \mathbf{20}$.

3. Scaling a feature by $10\times$ blows up its variance by $100\times$, making the loss landscape $100\times$ steeper in that weight direction (causing gradient descent to zigzag or diverge) and pushing dot products into saturated Softmax/sigmoid regions. Normalization restores mean $\approx 0$ and variance $\approx 1$ across features. </details>

## Lesson 5.2: Conditional Probability & Bayes' Rule

**Watch:** [Bayesian Linear Regression](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DZ6HGJMUakmc) — *ritvikmath (16:28)*

**ILO:** Apply Bayes' theorem to update beliefs and explain how a Gaussian prior connects to $L_2$ weight decay / MAP.

### Companion Text Lesson

> **Bridge Note:** ritvikmath jumps straight into Bayesian linear regression (Ridge). Start with the discrete Bayes formula below so you have rock-solid intuition for base-rate updates, then see how **MAP estimation** turns a Gaussian prior directly into neural-network **weight decay**.

**1. Bayes' Theorem (Updating Beliefs):** 

$$
P(A \mid B) = \frac{P(B \mid A)\,P(A)}{P(B)} = \frac{P(B \mid A)\,P(A)}{P(B \mid A)\,P(A) + P(B \mid \neg A)\,P(\neg A)}
$$

* $P(A)$: **Prior** (how common $A$ is before seeing evidence $B$).

* $P(B \mid A)$: **Likelihood** (how likely evidence $B$ is if $A$ is true).

* $P(A \mid B)$: **Posterior** (updated belief after seeing $B$).

**2. From Bayes to** $L_2$ **Weight Decay (MAP Estimation):**

In ML, $A$ is your weights $\mathbf{w}$ and $B$ is your training data $\mathcal{D}$. Maximizing the posterior (**MAP**) is equivalent to minimizing the negative log-posterior: 

$$
\min_{\mathbf{w}} \; -\log P(\mathbf{w} \mid \mathcal{D}) \;=\; \underbrace{-\log P(\mathcal{D} \mid \mathbf{w})}_{\text{Data Loss (MSE / CE)}} \;+\; \underbrace{-\log P(\mathbf{w})}_{\text{Regularization Penalty}}
$$

 Plug in a zero-mean **Gaussian prior** $P(w_i) \propto \exp\!\left(-\frac{w_i^2}{2\tau^2}\right)$: taking $-\log$ gives $+\frac{1}{2\tau^2}\sum_i w_i^2 = \lambda \|\mathbf{w}\|_2^2$—literally $L_2$ **regularization / weight decay**! A tighter prior (smaller $\tau$) means a larger $\lambda$, pulling weights more strongly toward zero. (A **Laplace prior** $\propto e^{-|w_i|/b}$ gives $L_1$ **regularization** $\lambda \|\mathbf{w}\|_1$!)

> **Common Trap (The Base-Rate Fallacy):** Confusing $P(\text{Alert} \mid \text{Fraud}) = 99\%$ with $P(\text{Fraud} \mid \text{Alert})$. If fraud is rare ($0.1\%$ base rate) and your detector has a $1\%$ false-positive rate, **over 90% of flagged alerts are still false alarms**!

### Quick Check Quiz

**Q1 (Prior-to-Penalty Match):** Placing a zero-mean Gaussian prior on neural network weights in MAP estimation is mathematically equivalent to adding:

* A) Dropout during inference

* B) $L_1$ (Lasso) penalty

* C) $L_2$ (Ridge / weight decay) penalty

* D) Early stopping at epoch 1

<details> <summary>Answer & Explanation</summary>

**Correct: C.** $-\log\!\left(e^{-w^2/(2\tau^2)}\right) = \frac{w^2}{2\tau^2}$, which is a quadratic ($L_2$) penalty on weight magnitude. </details>

**Q2 (Prior Strength):** In MAP estimation with a Gaussian prior $\mathcal{N}(0, \tau^2)$, making the prior variance $\tau^2$ **smaller** has what effect on regularization strength $\lambda$?

* A) Increases $\lambda$ (stronger shrinkage)

* B) Decreases $\lambda$ (weaker shrinkage)

* C) Sets $\lambda$ to zero

* D) Flips the sign of weights

<details> <summary>Answer & Explanation</summary>

**Correct: A.** Since $\lambda \propto 1/\tau^2$, a tighter prior around $0$ penalizes large weights more heavily. </details>

**Q3 (Exact Bayes Calculation):** A classifier screens emails where $10\%$ are spam ($P(S) = 0.10$). It flags $90\%$ of real spam ($P(F \mid S) = 0.90$) and falsely flags $5\%$ of legitimate emails ($P(F \mid \neg S) = 0.05$). If an email is flagged, what is $P(S \mid F)$?

<details> <summary>Answer & Explanation</summary>

* $P(F) = (0.10)(0.90) + (0.90)(0.05) = 0.09 + 0.045 = 0.135$.

* $P(S \mid F) = \frac{0.09}{0.135} = \frac{2}{3} \approx \mathbf{66.7\%}$.

* *Trap:* Answering $90\%$ confuses $P(F \mid S)$ with $P(S \mid F)$. </details>

### Study Scratchpad Exercise

1. A rare-disease classifier has $P(\text{Disease}) = 0.01$, true-positive rate $P(\text{Pos} \mid \text{Disease}) = 0.95$, and false-positive rate $P(\text{Pos} \mid \text{Healthy}) = 0.05$.

   * Compute $P(\text{Pos})$ and the posterior $P(\text{Disease} \mid \text{Pos})$.

   * Explain in one sentence why a "95% accurate" test can still be wrong most of the time when it flags positive.

2. Write out $-\log P(w)$ for a Laplace prior $P(w) = \frac{1}{2b}\exp\!\left(-\frac{|w|}{b}\right)$ and drop constants independent of $w$ to show why it yields $L_1$ regularization.

**Self-Check Rubric:**

* \[ \] Computed $P(\text{Pos}) = 0.059$ and $P(\text{Disease} \mid \text{Pos}) \approx 16.1\%$.

* \[ \] Explained the base-rate effect (false positives from the 99% healthy pool outnumber true positives).

* \[ \] Derived $-\log P(w) = \frac{1}{b}|w| + \text{const}$ cleanly.

<details> <summary>Worked Model Solution</summary>

1. $P(\text{Pos}) = (0.01)(0.95) + (0.99)(0.05) = 0.0095 + 0.0495 = \mathbf{0.059}$.

   $P(\text{Disease} \mid \text{Pos}) = \frac{0.0095}{0.059} \approx \mathbf{16.1\%}$.

   Because $99\%$ of people are healthy, even a $5\%$ false-positive rate generates $5\times$ more false alarms ($4.95\%$) than true positives ($0.95\%$).

2. $-\log\!\left(\frac{1}{2b}e^{-|w|/b}\right) = \log(2b) + \frac{1}{b}|w|$. Dropping the constant $\log(2b)$ leaves $\lambda |w|$ with $\lambda = 1/b$ ($L_1$ penalty). </details>

## Lesson 5.3: Distributions & Maximum Likelihood (MLE)

**Watch:** [Maximum Likelihood Estimate in Machine Learning](https://www.youtube.com/watch?v=2PfGO753UHk) — *Normalized Nerd (16:38)*

**ILO:** Match Bernoulli, Categorical, and Gaussian distributions to ML tasks and show how maximizing log-likelihood yields MSE/BCE.

### Companion Text Lesson

> **Bridge Note:** Normalized Nerd derives both **MSE** (from Gaussian MLE) and **Binary Cross-Entropy** (from Bernoulli MLE). The table below extends that exact same principle to the **Categorical** distribution for multi-class classification and LLM next-token prediction.

**The Master Principle of Supervised Loss Functions:**

Every standard loss function is just **Negative Log-Likelihood (NLL)** under a specific probability distribution assumption: 

$$
\hat{\theta}_{\text{MLE}} = \arg\max_\theta \prod_{i=1}^n P(y_i \mid \mathbf{x}_i; \theta) \;=\; \arg\min_\theta \sum_{i=1}^n -\log P(y_i \mid \mathbf{x}_i; \theta)
$$

 We take the **log** for two reasons: (1) it turns products into sums (no floating-point underflow from multiplying $10{,}000$ small probabilities), and (2) derivatives of sums are clean and additive.

| ML Task | Assumed Distribution | Output Activation | Negative Log-Likelihood (Loss) | 
| ----- | ----- | ----- | ----- | 
| **Regression** (continuous $y$) | Gaussian $\mathcal{N}(\hat{y}, \sigma^2)$ | Linear (none) | **MSE:** $\frac{1}{n}\sum_i (\hat{y}_i - y_i)^2$ | 
| **Binary Classification** ($y \in \{0, 1\}$) | Bernoulli($p$) | Sigmoid $\sigma(z)$ | **BCE:** $-\bigl[y\log p + (1-y)\log(1-p)\bigr]$ | 
| **Multi-Class / LLM Token** ($K$ classes) | Categorical($p_1, \dots, p_K$) | Softmax($\mathbf{z}$) | **Cross-Entropy:** $-\sum_{k=1}^K y_k \log p_k = -\log p_{\text{true}}$ | 

> **Common Trap:** Using MSE loss for binary classification with a sigmoid output. When the model is confidently wrong ($y=1, p \approx 0.001$), MSE's gradient gets multiplied by $\sigma'(z) \approx 0.001$ and stalls—whereas BCE's $-\log p$ cancels out $\sigma'(z)$ completely, leaving a clean, strong gradient $(p - y) \approx -0.999$!

### Quick Check Quiz

**Q1 (Distribution-to-Loss Match):** You are training a next-token predictor over a 50,000-word vocabulary. Which distribution and loss correspond to MLE?

* A) Gaussian + MSE

* B) Bernoulli + BCE

* C) Categorical + Cross-Entropy

* D) Laplace + $L_1$ loss

<details> <summary>Answer & Explanation</summary>

**Correct: C.** Choosing 1 token out of $K = 50{,}000$ classes is a Categorical distribution; its negative log-likelihood is multi-class Cross-Entropy $-\log p_{\text{target}}$. </details>

**Q2 (Why Log-Likelihood?):** Why do we maximize $\sum_i \log P(y_i \mid \mathbf{x}_i)$ instead of directly maximizing $\prod_i P(y_i \mid \mathbf{x}_i)$?

* A) Logs change the argmax location

* B) Products underflow to zero in float

* C) Probabilities can be negative

* D) Logs remove the need for gradients

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Because $\log$ is strictly increasing, it preserves the exact same optimum while turning products like $0.5^{10000}$ (which underflows to `0.0` in float64) into well-behaved sums. </details>

**Q3 (Exact NLL):** A binary classifier predicts $p = 0.2$ for a positive example ($y = 1$). Write the exact negative log-likelihood expression (using natural log $\ln$).

<details> <summary>Answer & Explanation</summary>

$-\bigl[1 \cdot \ln(0.2) + 0 \cdot \ln(0.8)\bigr] = -\ln(0.2) = \ln(5) \approx \mathbf{1.609}$. </details>

### Study Scratchpad Exercise

1. Start from the Bernoulli probability mass function $P(y \mid p) = p^y (1 - p)^{1 - y}$ for $y \in \{0, 1\}$.

   * Take $-\log P(y \mid p)$ step by step to derive Binary Cross-Entropy.

2. Start from a 1D Gaussian likelihood $P(y \mid \hat{y}, \sigma^2) = \frac{1}{\sqrt{2\pi\sigma^2}} \exp\!\left(-\frac{(y - \hat{y})^2}{2\sigma^2}\right)$ with fixed $\sigma^2$.

   * Take $-\log P(y \mid \hat{y}, \sigma^2)$ and explain which terms drop out during optimization to leave $(y - \hat{y})^2$.

3. Explain in one sentence why assuming **Laplace** noise instead of Gaussian noise leads to **MAE** ($|y - \hat{y}|$) instead of MSE.

**Self-Check Rubric:**

* \[ \] Derived $-\bigl[y\log p + (1-y)\log(1-p)\bigr]$ cleanly from $\log(a^b) = b\log a$.

* \[ \] Showed $\log\sqrt{2\pi\sigma^2}$ is constant in $\hat{y}$ and $\frac{1}{2\sigma^2}$ is a positive scale factor.

* \[ \] Connected Laplace's $-|y - \hat{y}|/b$ exponent directly to MAE.

<details> <summary>Worked Model Solution</summary>

1. $-\log\bigl(p^y(1-p)^{1-y}\bigr) = -\bigl(\log(p^y) + \log((1-p)^{1-y})\bigr) = \mathbf{-\bigl[y\log p + (1-y)\log(1-p)\bigr]}$.

2. $-\log P(y \mid \hat{y}, \sigma^2) = \frac{1}{2}\log(2\pi\sigma^2) + \frac{1}{2\sigma^2}(y - \hat{y})^2$. Since $\sigma^2$ is fixed, the first term is a constant and $\frac{1}{2\sigma^2} > 0$ only scales the objective—so minimizing NLL is identical to minimizing $(y - \hat{y})^2$.

3. The Laplace density has $\exp(-|y - \hat{y}|/b)$ instead of a squared exponent, so taking $-\log$ gives $|y - \hat{y}|$ (Mean Absolute Error), which is more robust to outliers. </details>

# Module 6: Information Theory & Attention Capstone

## Lesson 6.1: Entropy, Cross-Entropy & KL Divergence

**Watch:** [A Short Introduction to Entropy, Cross-Entropy and KL-Divergence](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DErfnhcEV1O8) — *Aurélien Géron (10:41)*

**ILO:** Compute Shannon entropy, cross-entropy, and KL divergence for discrete distributions and interpret them as loss signals.

### Companion Text Lesson

> **Bridge Note:** Note two tiny slide typos Aurélien Géron flags in his video description (a flipped sign at `5:05` and probabilities not summing to 100% at `8:43`). The equations below are verified clean, and we add **KL asymmetry**—a core concept in RLHF, VAEs, and knowledge distillation.

For a true distribution $P$ and a model's predicted distribution $Q$ over discrete outcomes $i$:

* **Shannon Entropy** $H(P)$**:** Minimum average surprise (in bits if $\log_2$, nats if $\ln$): 

  $$
  H(P) = -\sum_i P(i) \log P(i)
  $$

* **Cross-Entropy** $H(P, Q)$**:** Average surprise when using model $Q$ to encode events from $P$: 

  $$
  H(P, Q) = -\sum_i P(i) \log Q(i)
  $$

* **KL Divergence** $D_{\text{KL}}(P \| Q)$**:** The *extra* penalty paid because $Q \neq P$: 

  $$
  D_{\text{KL}}(P \| Q) = H(P, Q) - H(P) = \sum_i P(i) \log \frac{P(i)}{Q(i)} \ge 0
  $$

**Why Minimizing Cross-Entropy = Minimizing KL Divergence:** Your dataset's true entropy $H(P)$ does not depend on your model weights $\theta$, so $\nabla_\theta H(P, Q_\theta) = \nabla_\theta D_{\text{KL}}(P \| Q_\theta)$.

**KL Is Asymmetric (**$D_{\text{KL}}(P \| Q) \neq D_{\text{KL}}(Q \| P)$**):**

Let $P = [0.5, 0.5]$ and $Q = [0.8, 0.2]$ (in bits, $\log_2$):

* $H(P) = 1.000\text{ bit}$, $\quad H(P, Q) = -0.5\log_2(0.8) - 0.5\log_2(0.2) = \mathbf{1.322\text{ bits}}$.

* $D_{\text{KL}}(P \| Q) = 1.322 - 1.000 = \mathbf{0.322\text{ bits}}$.

* $D_{\text{KL}}(Q \| P) = 0.8\log_2(1.6) + 0.2\log_2(0.4) = \mathbf{0.278\text{ bits}} \neq 0.322$!

> **Common Trap:** Confusing $\log_2$ (bits, used in information theory videos) with $\ln$ (nats, used in PyTorch `CrossEntropyLoss`). They differ only by a constant factor ($\ln 2 \approx 0.693$), so the optimal weights are identical—just remember that a uniform guess over 2 classes has loss $\ln(2) \approx 0.693$ in PyTorch, and over $K$ classes has loss $\ln(K)$!

### Quick Check Quiz

**Q1 (PyTorch Sanity Check):** You initialize a 10-class classifier randomly (so it predicts roughly uniform $0.10$ for every class). What initial `CrossEntropyLoss` (in nats, $\ln$) should you expect at step 0?

* A) $\approx 0.10$

* B) $\approx 0.69$

* C) $\approx 2.30$

* D) $\approx 10.0$

<details> <summary>Answer & Explanation</summary>

**Correct: C (**$\approx 2.30$**).** $-\ln(0.10) = \ln(10) \approx \mathbf{2.3026}$. Checking that initial loss $\approx \ln(K)$ is one of the fastest real-world debugging tricks in deep learning! </details>

**Q2 (KL Properties):** Which statement about KL divergence $D_{\text{KL}}(P \| Q)$ is **false**?

* A) Always greater than or equal to zero

* B) Equals zero only when $P = Q$

* C) Always symmetric: $D_{\text{KL}}(P\|Q) = D_{\text{KL}}(Q\|P)$

* D) Equals $H(P, Q) - H(P)$

<details> <summary>Answer & Explanation</summary>

**Correct: C.** KL divergence is **not** a true distance metric because $D_{\text{KL}}(P \| Q) \neq D_{\text{KL}}(Q \| P)$ in general. </details>

**Q3 (Exact Entropy):** A biased coin has $P(\text{Heads}) = 1.0$ and $P(\text{Tails}) = 0.0$. What is its Shannon entropy $H(P)$?

<details> <summary>Answer & Explanation</summary>

$0$ **bits.** There is zero uncertainty/surprise (by convention, $0 \log 0 = 0$, and $-1 \log 1 = 0$). </details>

### Study Scratchpad Exercise

A 3-class classifier receives an image whose true one-hot label is $P = [1, 0, 0]$. Compare three different model predictions using natural-log cross-entropy $L = -\ln(q_{\text{true}})$:

* **Model A (Confident right):** $Q_A = [0.90, 0.05, 0.05]$

* **Model B (Uncertain):** $Q_B = [0.50, 0.25, 0.25]$

* **Model C (Confident wrong):** $Q_C = [0.10, 0.85, 0.05]$

1. Compute the cross-entropy loss for Models A, B, and C.

2. Notice the step from $0.90 \to 0.50$ drops probability by $0.40$, and $0.50 \to 0.10$ *also* drops probability by $0.40$. Compare how much the loss increases in each jump and explain why that curvature is useful for training.

3. For a uniform true distribution $P = [0.5, 0.5]$ and $Q = [0.9, 0.1]$, compute $H(P)$ and $D_{\text{KL}}(P \| Q)$ in bits ($\log_2$).

**Self-Check Rubric:**

* \[ \] Computed exact nats: $L_A \approx 0.105$, $L_B \approx 0.693$, $L_C \approx 2.303$.

* \[ \] Noted the second jump ($+1.61$) is nearly $3\times$ harsher than the first ($+0.59$), heavily punishing confident mistakes.

* \[ \] Computed $H(P) = 1.0$ bit and $D_{\text{KL}}(P\|Q) \approx 0.737$ bits.

<details> <summary>Worked Model Solution</summary>

1. $L_A = -\ln(0.90) \approx \mathbf{0.1054}$; $\quad L_B = -\ln(0.50) \approx \mathbf{0.6931}$; $\quad L_C = -\ln(0.10) \approx \mathbf{2.3026}$.

2. First jump: $+0.588$. Second jump: $+1.610$. Because $-\ln(q) \to \infty$ as $q \to 0$, cross-entropy delivers a massive gradient penalty whenever the model is confidently wrong.

3. $H(P) = 1.0$ bit; $H(P, Q) = -0.5\log_2(0.9) - 0.5\log_2(0.1) \approx 0.076 + 1.661 = 1.737$ bits; $D_{\text{KL}}(P\|Q) = 1.737 - 1.0 = \mathbf{0.737\text{ bits}}$. </details>

## Lesson 6.2: Softmax, Logits & Numerical Stability

**Watch:** [Softmax Function Explained In Depth with 3D Visuals](https://www.youtube.com/watch?v=ytbYRIN0N4g) — *Elliot Waite (17:39)*

**ILO:** Convert logits to probabilities via Softmax, explain temperature scaling, and apply the max-subtraction stability trick.

### Companion Text Lesson

> **Bridge Note:** Elliot Waite gives deep geometric intuition for how Softmax turns raw logits into probabilities. Below are the two engineering essentials you need in real code and LLM sampling: **temperature scaling (**$T$**)** and the **max-subtraction stability trick**.

Given raw logits $\mathbf{z} = [z_1, \dots, z_K]$ and temperature $T > 0$: 

$$
\text{softmax}(\mathbf{z} / T)_i = \frac{e^{z_i / T}}{\sum_{j=1}^K e^{z_j / T}}
$$

**1. Temperature Scaling (**$T$**) on Logits** $\mathbf{z} = [2, 1, 0]$**:**

| Temperature | Scaled Logits $\mathbf{z}/T$ | Output Probabilities | Sampling Behavior | 
| ----- | ----- | ----- | ----- | 
| $T = 0.5$ (cold) | $[4, 2, 0]$ | `[0.867, 0.117, 0.016]` | **Sharper:** approaches greedy `argmax` as $T \to 0$ | 
| $T = 1.0$ (default) | $[2, 1, 0]$ | `[0.665, 0.245, 0.090]` | Standard calibrated Softmax | 
| $T = 2.0$ (hot) | $[1, 0.5, 0]$ | `[0.507, 0.307, 0.186]` | **Flatter:** approaches uniform $[1/K, \dots, 1/K]$ as $T \to \infty$ | 

**2. Shift Invariance & Numerical Stability (Why Naive Softmax Crashes):**

Try computing naive Softmax on logits `[1000, 999, 998]` in Python: $e^{1000} = \text{inf}$, so $\text{inf} / \text{inf} = \mathbf{\text{NaN}}$!

Because multiplying top and bottom by $e^{-c}$ cancels out, Softmax is **shift-invariant**: 

$$
\text{softmax}(\mathbf{z}) = \text{softmax}(\mathbf{z} - c) \quad \text{for any scalar } c
$$

 Setting $c = \max(\mathbf{z})$ turns `[1000, 999, 998]` into `[0, -1, -2]`. Now every exponent is $\le 0$, so $e^{z_i - c} \in (0, 1]$—**zero overflow, ever!** (The same shift gives the **Log-Sum-Exp** trick for `log_softmax`: $\log \sum_j e^{z_j} = c + \log \sum_j e^{z_j - c}$.)

> **Common Trap:** Calling `torch.softmax(logits)` and then passing probabilities into `CrossEntropyLoss`! PyTorch's `CrossEntropyLoss` expects **raw logits** and internally applies `log_softmax` using the max-subtraction trick. Applying Softmax twice compresses probabilities toward uniform and wrecks gradients.

### Quick Check Quiz

**Q1 (Shift Invariance):** What is the exact difference between $\text{softmax}([100, 101, 102])$ and $\text{softmax}([-2, -1, 0])$?

* A) Zero (mathematically identical)

* B) First is $e^{102}\times$ larger

* C) First is sharper than second

* D) Second sums to zero

<details> <summary>Answer & Explanation</summary>

**Correct: A.** Subtracting $c = 102$ from every logit cancels out of numerator and denominator, producing the exact same probability vector—without overflowing floating point. </details>

**Q2 (Temperature Effect):** You raise an LLM's sampling temperature from $T = 0.5$ to $T = 2.0$. What happens to the entropy of the next-token probability distribution?

* A) Drops to zero

* B) Decreases slightly

* C) Increases (flatter distribution)

* D) Stays completely unchanged

<details> <summary>Answer & Explanation</summary>

**Correct: C.** Dividing logits by a larger $T$ shrinks gaps between them, spreading probability mass more evenly across tokens (higher entropy, more creative/random outputs). </details>

**Q3 (Spot the Bug):** A teammate writes:

```
def stable_softmax(z):
    e = np.exp(z - np.min(z))
    return e / np.sum(e)

```

Why does this still return `NaN` on `z = [0, 1000]`?

<details> <summary>Answer & Explanation</summary>

They subtracted `np.min(z)` instead of **`np.max(z)`**! On `[0, 1000]`, `z - min(z)` is still `[0, 1000]`, so `np.exp(1000)` still overflows to `inf`. Subtracting `np.max(z)` gives `[-1000, 0]`, where `exp(-1000)` safely underflows to `0.0` and `exp(0) = 1.0`. </details>

### Study Scratchpad Exercise

Given logits $\mathbf{z} = [1002, 1001, 1000]$:

1. Apply the max-subtraction trick to get shifted logits $\tilde{\mathbf{z}}$.

2. Compute the Softmax probabilities at $T = 1.0$ and $T = 0.5$ (use $e^0 = 1$, $e^{-1} \approx 0.368$, $e^{-2} \approx 0.135$, $e^{-4} \approx 0.018$).

3. Explain in 1–2 sentences what happens to the top class probability as $T$ drops from $1.0$ to $0.5$, and why `log_softmax` is preferred over `log(softmax(z))` when computing cross-entropy.

**Self-Check Rubric:**

* \[ \] Shifted logits to $[0, -1, -2]$ before exponentiating.

* \[ \] Computed $T=1.0 \to [0.665, 0.245, 0.090]$ and $T=0.5 \to [0.867, 0.117, 0.016]$.

* \[ \] Explained that `log(softmax)` risks `log(0) = -inf` on small probabilities, whereas `log_softmax` stays linear in the shifted logits.

<details> <summary>Worked Model Solution</summary>

1. $c = 1002 \implies \tilde{\mathbf{z}} = \mathbf{[0, -1, -2]}$.

2. * $T = 1.0$**:** $e^{\tilde{\mathbf{z}}} \approx [1, 0.368, 0.135]$, sum $= 1.503 \implies \mathbf{[0.665, 0.245, 0.090]}$.

   * $T = 0.5$**:** $\tilde{\mathbf{z}}/0.5 = [0, -2, -4] \implies e^{\tilde{\mathbf{z}}/0.5} \approx [1, 0.135, 0.018]$, sum $= 1.153 \implies \mathbf{[0.867, 0.117, 0.016]}$.

3. Halving $T$ jumps the top class from $66.5\%$ to $86.7\%$. Computing `log_softmax` directly as $\tilde{z}_i - \log \sum_j e^{\tilde{z}_j}$ avoids ever taking `log(0)` when an exponent underflows to `0.0`. </details>

## Lesson 6.3 (Capstone): The Math of Scaled Dot-Product Attention

**Watch:** [The math behind Attention: Keys, Queries, and Values matrices](https://www.youtube.com/watch?v=UPtG_38Oq8o) — *Luis Serrano Academy (36:16; core math chapters `4:46–28:41`)*

**ILO:** Trace every matrix shape, dot product, $\frac{1}{\sqrt{d_k}}$ variance scaling, and Softmax step in scaled dot-product attention.

### Companion Text Lesson

> **Bridge Note:** This capstone pulls together **every module in the course**: dot products & matrix shapes (Module 1), projections (Module 2), gradients & vanishing flow (Modules 3–4), variance of sums (Module 5), and Softmax (Module 6). Luis Serrano walks through $Q, K, V$ intuitively—below is the exact shape pipeline and the $\frac{1}{\sqrt{d_k}}$ **variance proof**.

$$
\text{Attention}(Q, K, V) = \text{softmax}\!\left(\frac{Q K^\top}{\sqrt{d_k}}\right) V
$$

**1. End-to-End Shape Trace (Sequence length** $T$**, key/query dim** $d_k$**, value dim** $d_v$**):**

| Step | Expression | Shape | What It Computes | 
| ----- | ----- | ----- | ----- | 
| **1. Project** | $Q = XW_Q,\; K = XW_K,\; V = XW_V$ | $Q, K: (T, d_k);\; V: (T, d_v)$ | Linear transformations (Lesson 1.2) | 
| **2. Scores** | $S = Q K^\top$ | $(T, d_k)@(d_k, T) \to (T, T)$ | Pairwise dot-product similarity (Lesson 1.1) | 
| **3. Scale** | $\tilde{S} = S / \sqrt{d_k}$ | $(T, T)$ | Keeps variance $\approx 1$ (Lesson 5.1) | 
| **4. Mask** *(causal)* | Add $-\infty$ to upper triangle | $(T, T)$ | Blocks tokens from peeking at future tokens | 
| **5. Weights** | $A = \text{softmax}(\tilde{S})$ *(row-wise)* | $(T, T)$ | Each row sums to $1$ (Lesson 6.2) | 
| **6. Mix** | $\text{Out} = A V$ | $(T, T)@(T, d_v) \to (T, d_v)$ | Weighted average of value vectors | 

**2. Why Divide by** $\sqrt{d_k}$ **(Not** $d_k$**)?**

Suppose entries of $\mathbf{q}$ and $\mathbf{k}$ are independent with mean $0$ and variance $1$. Each product $q_i k_i$ has mean $0$ and variance $1$. Summing $d_k$ independent terms gives: 

$$
\text{Var}(\mathbf{q} \cdot \mathbf{k}) = \sum_{i=1}^{d_k} 1 = d_k \implies \text{Std}(\mathbf{q} \cdot \mathbf{k}) = \sqrt{d_k}
$$

 For $d_k = 64$, raw dot products have standard deviation $8$, pushing Softmax logits into extreme values (like `[+12, -4]`) where Softmax saturates to `[0.999999, 0.000001]` and **gradients vanish** (Lesson 4.3)! Dividing by $\sqrt{d_k}$ restores $\text{Var}\!\left(\frac{\mathbf{q}\cdot\mathbf{k}}{\sqrt{d_k}}\right) = \frac{d_k}{(\sqrt{d_k})^2} = 1$ (by the scaling law from Lesson 5.1!).

> **Common Trap:** Applying Softmax **column-wise** instead of **row-wise**, or setting future mask positions to `0` instead of `-inf` *before* Softmax. Remember: $e^0 = 1$ (non-zero weight!), whereas $e^{-\infty} = 0$ cleanly zeroes out future tokens.

### Quick Check Quiz

**Q1 (Shape Check):** A sequence has $T = 128$ tokens, $d_k = 64$, and $d_v = 32$. What are the shapes of (a) the attention weight matrix $A = \text{softmax}(QK^\top / \sqrt{d_k})$ and (b) the final output $AV$?

<details> <summary>Answer & Explanation</summary>

(a) $A$ has shape **`(128, 128)`** ($T \times T$, which is why standard attention scales quadratically $O(T^2)$ with context length!).

(b) $AV$ has shape **`(128, 32)`** ($T \times d_v$). </details>

**Q2 (Scaling Law Recall):** If $\mathbf{q}, \mathbf{k} \in \mathbb{R}^{100}$ have independent entries with mean $0$ and variance $1$, what is the variance of $\frac{\mathbf{q} \cdot \mathbf{k}}{100}$ (mistakenly dividing by $d_k$ instead of $\sqrt{d_k}$)?

* A) $0.01$

* B) $0.10$

* C) $1.00$

* D) $10.0$

<details> <summary>Answer & Explanation</summary>

**Correct: A (**$0.01$**).** $\text{Var}(\mathbf{q}\cdot\mathbf{k}) = 100$. Dividing by $100$ divides variance by $100^2 = 10{,}000$, giving $100 / 10{,}000 = \mathbf{0.01}$—squashing all scores near zero so attention collapses toward uniform! </details>

**Q3 (Causal Masking Bug):** To prevent token 1 from attending to token 2 in a GPT decoder, you overwrite the upper-right entry of $QK^\top / \sqrt{d_k}$ with `0.0` before calling `softmax`. What goes wrong?

* A) Softmax returns `NaN` immediately

* B) Future token still gets weight

* C) Matrix dimensions become invalid

* D) Variance grows by factor $d_k$

<details> <summary>Answer & Explanation</summary>

**Correct: B.** Since $e^0 = 1 > 0$, masking with `0.0` still leaks probability weight onto future tokens; you must mask with `-inf` (so $e^{-\infty} = 0$). </details>

### Study Scratchpad Exercise (Course Capstone!)

Hand-trace **unmasked** scaled dot-product attention for $T = 2$ tokens and $d_k = d_v = 2$: 

$$
Q = \begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix}, \qquad K = \begin{bmatrix} 1 & 0 \\ 1 & 1 \end{bmatrix}, \qquad V = \begin{bmatrix} 10 & 0 \\ 0 & 10 \end{bmatrix}
$$

1. Compute the raw score matrix $S = Q K^\top$ ($2 \times 2$).

2. Scale by $\frac{1}{\sqrt{d_k}} = \frac{1}{\sqrt{2}} \approx 0.707$.

3. Apply **row-wise Softmax** (use $e^0 = 1$, $e^{0.707} \approx 2.028$) to get the $2 \times 2$ attention weight matrix $A$. Verify both rows sum to $1$.

4. Multiply $A V$ to compute the final $2 \times 2$ output matrix, and briefly explain why Token 2 attends more strongly to Token 2 than to Token 1.

**Self-Check Rubric:**

* \[ \] Computed $S = \begin{bmatrix} 1 & 1 \\ 0 & 1 \end{bmatrix}$ and scaled matrix $\begin{bmatrix} 0.707 & 0.707 \\ 0 & 0.707 \end{bmatrix}$.

* \[ \] Applied row-wise Softmax to get Row 1 $= [0.500, 0.500]$ and Row 2 $\approx [0.330, 0.670]$.

* \[ \] Computed final output $\begin{bmatrix} 5.00 & 5.00 \\ 3.30 & 6.70 \end{bmatrix}$ and linked it to $q_2 \cdot k_2 = 1 > q_2 \cdot k_1 = 0$.

<details> <summary>Worked Model Solution</summary>

1. $S = Q K^\top = \begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix} \begin{bmatrix} 1 & 1 \\ 0 & 1 \end{bmatrix} = \mathbf{\begin{bmatrix} 1 & 1 \\ 0 & 1 \end{bmatrix}}$.

2. $\tilde{S} = S / \sqrt{2} \approx \mathbf{\begin{bmatrix} 0.707 & 0.707 \\ 0.000 & 0.707 \end{bmatrix}}$.

3. **Row-wise Softmax:**

   * Row 1 has equal entries `[0.707, 0.707]`, so weights are **`[0.500, 0.500]`**.

   * Row 2: $[e^0, e^{0.707}] \approx [1.000, 2.028]$, sum $= 3.028 \implies \mathbf{[0.330, 0.670]}$.

4. **Output** $AV$**:** 

   $$
   A V = \begin{bmatrix} 0.500 & 0.500 \\ 0.330 & 0.670 \end{bmatrix} \begin{bmatrix} 10 & 0 \\ 0 & 10 \end{bmatrix} = \mathbf{\begin{bmatrix} 5.00 & 5.00 \\ 3.30 & 6.70 \end{bmatrix}}
   $$

    Token 2's query $[0, 1]$ is orthogonal to Token 1's key $[1, 0]$ (score $0$) but aligns with Token 2's key $[1, 1]$ (score $1$), so it pulls $67\%$ of its output from $v_2 = [0, 10]$ and $33\%$ from $v_1 = [10, 0]$. </details>