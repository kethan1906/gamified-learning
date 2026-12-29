import type { TopicRow } from '.'
export const MATHEMATICS: Record<string, TopicRow[]> = {
  sets: [
    ['Count with overlapping sets|Test a relation', 'n(A ∪ B) = n(A) + n(B) − n(A ∩ B): what lies in both must not be counted twice.|A relation is an equivalence relation if it is reflexive, symmetric and transitive. It then splits the set into classes.', 'A set has 5 elements. How many subsets does it have?', ['32', '10', '25', '31'], 'Each element is in or out: 2⁵.'],
    ['Find domain and range|Compose and invert functions', 'g∘f means first f, then g. In general it differs from f∘g.|A function has an inverse only if it is one-one and onto. The graph of the inverse is the mirror image in y = x.', 'f(x) = 2x + 3. What is f⁻¹(x)?', ['(x − 3)/2', '(x + 3)/2', '2x − 3', '1/(2x + 3)'], 'Solve y = 2x + 3 for x.'],
  ],
  complex: [
    ['Work with modulus and argument', 'z = x + iy is a point in the plane. Its modulus is √(x² + y²) and its argument the angle from the positive x-axis.|To multiply complex numbers, multiply the moduli and add the arguments. Multiplying by i is a quarter turn.', 'What does multiplying by i do to a point in the Argand plane?', ['Turns it by 90° about the origin', 'Doubles its distance', 'Reflects it in the x-axis', 'Turns it by 180°'], 'i has modulus 1 and argument 90°.'],
    ['Use the discriminant|Use sum and product of roots', 'For ax² + bx + c = 0 the roots add to −b/a and multiply to c/a.|The discriminant b² − 4ac decides: positive gives two real roots, zero one repeated root, negative a pair of conjugate complex roots.', 'For which k has x² + kx + 9 = 0 equal roots?', ['k = ±6', 'k = ±3', 'k = 9', 'k = ±9'], 'k² − 36 = 0.'],
  ],
  matrices: [
    ['See a matrix as a movement of the plane|Multiply matrices', 'The columns of a 2 × 2 matrix show where the points (1, 0) and (0, 1) go.|AB means first B, then A. In general AB ≠ BA, and (AB)⁻¹ = B⁻¹A⁻¹.', 'A is 2 × 3 and B is 3 × 4. What is the order of AB?', ['2 × 4', '3 × 3', '4 × 2', 'It does not exist'], 'The inner numbers match and drop out.'],
    ['Evaluate determinants|Decide how many solutions a system has', 'A determinant is the factor by which areas or volumes grow. If it is zero, the matrix has no inverse.|A system has one solution if D ≠ 0. If D = 0, it has none or infinitely many. For an n × n matrix det(kA) = kⁿ det A.', 'A is 3 × 3 with det A = 5. What is det(2A)?', ['40', '10', '30', '15'], '2³ × 5.'],
  ],
  counting: [
    ['Choose between arrangements and selections', 'If order matters, count arrangements: nPr = n!/(n − r)!. If not, count selections: nCr = nPr/r!.|With repeated letters, divide by the factorial of each repetition. Round a table there are (n − 1)! arrangements.', 'In how many ways can the letters of LEVEL be arranged?', ['30', '120', '60', '20'], '5!/(2! 2!) = 30.'],
  ],
  binomial: [
    ['Find any term of an expansion', 'The general term of (a + b)ⁿ is nCr aⁿ⁻ʳ bʳ, with r counted from 0.|The coefficients add up to 2ⁿ. For the term without x, set its exponent to zero and solve for r.', 'What is the sum of the coefficients of (1 + x)⁸?', ['256', '128', '64', '8'], 'Put x = 1.'],
  ],
  sequences: [
    ['Sum arithmetic and geometric progressions', 'In an AP aₙ = a + (n − 1)d and Sₙ = n(first + last)/2. In a GP aₙ = arⁿ⁻¹.|An infinite GP adds up to a/(1 − r), but only for |r| < 1. For positive numbers the arithmetic mean is never below the geometric mean.', 'What is 1 + 1/2 + 1/4 + 1/8 + … ?', ['2', '1.5', '1.999', 'Infinity'], '1/(1 − 1/2).'],
  ],
  limits: [
    ['Evaluate standard limits|Test continuity', 'A limit is the value a function comes close to, whether or not it takes it. As x → 0, sin x/x → 1 and (eˣ − 1)/x → 1.|A function is continuous at a point if both one-sided limits exist and equal its value.', 'What is the limit of sin 3x/x as x → 0?', ['3', '1', '0', '1/3'], 'sin 3x/x = 3 × sin 3x/3x.'],
    ['Differentiate|Find tangents and normals', 'The derivative is the slope of the tangent. Use the product, quotient and chain rules to take functions apart.|A function that has a derivative is continuous, but not the other way round: |x| has a corner at 0.', 'Where does f(x) = |x − 2| have no derivative?', ['At x = 2', 'At x = 0', 'Nowhere', 'At x = −2'], 'The slopes on the two sides are −1 and 1.'],
    ['Find greatest and least values', 'At an inner maximum or minimum the derivative is zero. The second derivative tells which it is: negative for a maximum.|On a closed interval, check the end points too.', 'Two positive numbers add up to 20. What is their greatest product?', ['100', '96', '400', '75'], 'x(20 − x) is greatest at x = 10.'],
  ],
  integrals: [
    ['Find areas with definite integrals', 'A definite integral adds up thin strips: ∫ₐᵇ f dx = F(b) − F(a).|Parts below the axis count as negative, so split the interval when you need an area. For an odd function the integral from −a to a is zero.', 'What is the integral of x³ from −2 to 2?', ['0', '8', '4', '16'], 'x³ is odd, so the two halves cancel.'],
    ['Choose between substitution, parts and partial fractions', 'Substitute when the derivative of an inner function is present. Integrate by parts for products such as x eˣ.|Split rational functions into partial fractions. A square root of a² − x² calls for x = a sin θ.', 'What is ∫ 2x cos(x²) dx?', ['sin(x²) + C', '−sin(x²) + C', '2 sin(x²) + C', 'x² sin x + C'], 'Put u = x².'],
  ],
  'diff-eq': [
    ['Solve first-order equations', 'If the variables can be separated, bring each to its own side and integrate.|For dy/dx + Py = Q, multiply by e^(∫P dx). Order is that of the highest derivative, and degree is its power once roots are cleared.', 'The solution of dy/dx = ky is', ['y = Ce^(kx)', 'y = kx + C', 'y = Ckx', 'y = ln(kx) + C'], 'Growth in proportion to the amount present is exponential.'],
  ],
  coordinate: [
    ['Use slopes and distances', 'Parallel lines have equal slopes. For perpendicular lines the product of the slopes is −1.|The distance from (x₁, y₁) to ax + by + c = 0 is |ax₁ + by₁ + c|/√(a² + b²).', 'What is the distance of the origin from 3x + 4y = 10?', ['2', '10', '5', '10/7'], '10/√(9 + 16).'],
    ['Find centre and radius|Find tangents to a circle', 'x² + y² + 2gx + 2fy + c = 0 has centre (−g, −f) and radius √(g² + f² − c).|A line touches a circle when its distance from the centre equals the radius.', 'What is the radius of x² + y² − 6x + 8y = 0?', ['5', '10', '25', '7'], '√(9 + 16).'],
    ['Recognise each conic|Use eccentricity, foci and axes', 'All conics are cuts of a cone: an ellipse has e < 1, a parabola e = 1 and a hyperbola e > 1.|y² = 4ax has its focus at (a, 0). For an ellipse b² = a²(1 − e²), for a hyperbola b² = a²(e² − 1).', 'What is the eccentricity of x²/25 + y²/16 = 1?', ['3/5', '4/5', '5/3', '9/25'], '√(1 − 16/25).'],
  ],
  space: [
    ['Work with lines and planes in space', 'Direction cosines satisfy l² + m² + n² = 1. A plane ax + by + cz = d has the normal (a, b, c).|The shortest distance between skew lines lies along b₁ × b₂.', 'Which vector is normal to the plane 2x − y + 3z = 7?', ['(2, −1, 3)', '(2, 1, 3)', '(7, 7, 7)', '(−1, 2, 3)'], 'The coefficients give the normal.'],
  ],
  vectors: [
    ['Use dot and cross products', 'a·b = |a||b| cos θ is a number, zero for perpendicular vectors. a × b is a vector at right angles to both, zero for parallel ones.|The length of a × b is the area of the parallelogram. The scalar triple product is the volume of a box.', 'a·b = 0 and neither vector is zero. The vectors are', ['Perpendicular', 'Parallel', 'Equal', 'Opposite'], 'cos θ = 0.'],
  ],
  chance: [
    ['Find mean, variance and standard deviation', 'Variance is the mean of the squares minus the square of the mean.|Adding a constant to all data moves the mean but not the spread. Multiplying by k multiplies the standard deviation by |k| and the variance by k².', 'Every value in a data set is raised by 5. The standard deviation', ['Stays the same', 'Rises by 5', 'Rises by 25', 'Becomes 5 times as large'], 'The distances from the mean do not change.'],
    ["Use conditional probability and Bayes' theorem", 'P(A|B) = P(A ∩ B)/P(B). Events are independent if P(A ∩ B) = P(A)P(B).|Bayes\' theorem turns a conditional probability round: how likely is a cause once the result is known?', 'Two fair dice are thrown. What is the probability that the sum is 7?', ['1/6', '1/12', '7/36', '1/7'], 'Six of the 36 pairs give 7.'],
  ],
  trig: [
    ['Use identities and general solutions', 'sin² + cos² = 1 comes straight from the unit circle. sin 2θ = 2 sin θ cos θ and cos 2θ = 1 − 2 sin² θ.|sin x = sin α has the solutions nπ + (−1)ⁿα, and cos x = cos α has 2nπ ± α.', 'What is the greatest value of 3 sin x + 4 cos x?', ['5', '7', '4', '1'], '√(3² + 4²).'],
  ],
}
