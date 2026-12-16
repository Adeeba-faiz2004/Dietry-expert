const STORAGE_KEY = "dietary_budget_expert_kb_v1";

const DEFAULT_KB = {
  ingredients: [
    { id: "eggs", label: "Eggs (Anday)" },
    { id: "lentils", label: "Lentils / Daal" },
    { id: "wheat", label: "Whole Wheat / Roti" },
    { id: "dairy", label: "Milk / Yogurt (Doodh / Dahi)" },
    { id: "veggies", label: "Seasonal Vegetables (Sabzi)" },
    { id: "chicken", label: "Chicken / Lean Meat" },
    { id: "rice", label: "Rice (Chawal)" },
    { id: "fruit", label: "Seasonal Fruit (Banana / Apple)" }
  ],
  budgets: {
    low: {
      label: "Low (Under Rs. 300 / day)",
      calorieAdj: -100,
      advice: "Prioritize low-cost staples (eggs, lentils, whole wheat roti, seasonal vegetables)."
    },
    medium: {
      label: "Moderate (Rs. 300 – Rs. 700 / day)",
      calorieAdj: 0,
      advice: "Combine staples with dairy, seasonal fruit, or moderate protein portions."
    },
    high: {
      label: "Flexible (Rs. 700+ / day)",
      calorieAdj: 120,
      advice: "Allow wider protein variety (such as chicken/lean meat) alongside staples."
    }
  },
  goals: {
    balanced: {
      name: "Balanced Healthy Maintenance",
      baseCalories: 1950,
      carbsRatio: 0.50,
      proteinRatio: 0.25,
      fatRatio: 0.25,
      breakfast: "1–2 eggs + 1–2 whole-wheat rotis + 1 cup milk/yogurt.",
      lunch: "1 bowl daal or chicken + 1 serving seasonal sabzi + roti/rice.",
      dinner: "1 serving seasonal vegetables + daal/protein + 1–2 rotis.",
      snack: "1 seasonal fruit or yogurt/milk."
    },
    weight_loss: {
      name: "Weight Loss (Light & High-Fiber)",
      baseCalories: 1550,
      carbsRatio: 0.35,
      proteinRatio: 0.35,
      fatRatio: 0.30,
      breakfast: "1 boiled/poached egg + 1 whole-wheat roti (minimal oil) + unsweetened tea/water.",
      lunch: "1 small bowl daal + generous seasonal vegetable salad/sabzi + 1 roti (low oil).",
      dinner: "Light seasonal vegetable dish + half bowl daal or 1 small roti (early dinner).",
      snack: "1 medium seasonal fruit or roasted chana/cucumber."
    },
    weight_gain: {
      name: "Weight Gain / Muscle Recovery",
      baseCalories: 2450,
      carbsRatio: 0.52,
      proteinRatio: 0.25,
      fatRatio: 0.23,
      breakfast: "2 eggs + 2 whole-wheat rotis with light ghee/butter + 1 glass milk.",
      lunch: "1.5 cups rice or 2 rotis + chicken/daal + seasonal vegetables.",
      dinner: "1–2 rotis or rice + daal/protein + 1 glass warm milk/yogurt.",
      snack: "1–2 bananas or seasonal fruit + roasted peanuts/chana."
    }
  }
};

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadKnowledgeBase() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return cloneData(DEFAULT_KB);
    const parsed = JSON.parse(saved);
    return {
      ingredients: Array.isArray(parsed.ingredients)
        ? parsed.ingredients
        : cloneData(DEFAULT_KB.ingredients),
      budgets: parsed.budgets && parsed.budgets.low && parsed.budgets.medium && parsed.budgets.high
        ? parsed.budgets
        : cloneData(DEFAULT_KB.budgets),
      goals: parsed.goals && parsed.goals.balanced && parsed.goals.weight_loss && parsed.goals.weight_gain
        ? parsed.goals
        : cloneData(DEFAULT_KB.goals)
    };
  } catch (e) {
    return cloneData(DEFAULT_KB);
  }
}

function saveKnowledgeBase(kb) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(kb));
}

function resetKnowledgeBase() {
  localStorage.removeItem(STORAGE_KEY);
  return cloneData(DEFAULT_KB);
}

function calculateNutritionMath(goalKey, budgetKey, selectedIds, customItems, kb, age = 22, weight = 60) {
  const goalRule = kb.goals[goalKey] || kb.goals.balanced;
  const budgetRule = kb.budgets[budgetKey] || kb.budgets.medium;

  const safeAge = Math.max(10, Math.min(100, Number(age) || 22));
  const safeWeight = Math.max(25, Math.min(250, Number(weight) || 60));

  // Base calories + budget tier adjustment
  let calories = Number(goalRule.baseCalories) + (Number(budgetRule.calorieAdj) || 0);

  // Weight-based adjustment relative to 60 kg baseline (10 kcal per kg diff, safely capped)
  const weightDiff = Math.max(-25, Math.min(35, safeWeight - 60));
  const weightAdj = Math.round(weightDiff * 10);
  calories += weightAdj;

  // Age-based metabolic adjustment
  let ageNote = "Adult metabolic baseline (18–54 yrs)";
  let ageAdj = 0;
  if (safeAge < 18) {
    ageNote = "Growing youth (<18 yrs): avoiding harsh calorie deficit";
    if (goalKey === "weight_loss") ageAdj = 150;
  } else if (safeAge >= 55) {
    ageNote = "Older adult (55+ yrs): gentle metabolic & protein-focus adjustment";
    ageAdj = -100;
  }

  calories = Math.max(1200, calories + ageAdj);

  // Macronutrient energy math (4 kcal/g Carbs, 4 kcal/g Protein, 9 kcal/g Fat)
  const proteinIds = ["eggs", "lentils", "dairy", "chicken"];
  const hasProteinSource =
    selectedIds.some((id) => proteinIds.includes(id)) || customItems.length > 0;
  const proteinBonus = hasProteinSource ? 4 : 0;

  const carbsGrams = Math.round((calories * goalRule.carbsRatio) / 4);
  const proteinGrams = Math.round((calories * goalRule.proteinRatio) / 4) + proteinBonus;
  const fatGrams = Math.round((calories * goalRule.fatRatio) / 9);
  const isProteinRich = proteinGrams >= Math.max(65, Math.round(safeWeight * 1.1));

  return {
    calories,
    weeklyCalories: calories * 7,
    carbsGrams,
    proteinGrams,
    fatGrams,
    isProteinRich,
    safeAge,
    safeWeight,
    weightAdj,
    ageAdj,
    ageNote
  };
}

function buildWeeklyPlan(goalRule, availableText) {
  const days = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"];
  return days.map((day) => ({
    day,
    breakfast: `${goalRule.breakfast} [Available: ${availableText}]`,
    lunch: `${goalRule.lunch} [Available: ${availableText}]`,
    dinner: `${goalRule.dinner} [Available: ${availableText}]`,
    snack: `${goalRule.snack} [Available: ${availableText}]`
  }));
}

function answerUserQuery(queryText, facts, math, kb, firedRules) {
  const q = (queryText || "").trim().toLowerCase();
  if (!q) return null;

  const budgetObj = kb.budgets[facts.budget] || kb.budgets.medium;
  const goalRule = kb.goals[facts.goal] || kb.goals.balanced;

  // R50: Protein / Muscle / Staple Protein Query
  if (q.includes("protein") || q.includes("protien") || q.includes("muscle") || q.includes("daal") || q.includes("egg")) {
    if (Array.isArray(firedRules)) {
      firedRules.push("R50 [Query Rule - Protein/Muscle]: Answered daily protein gram estimate and protein sources.");
    }
    return `For your profile (${math.safeAge} yrs, ${math.safeWeight} kg), estimated daily protein is ${math.proteinGrams}g (${math.isProteinRich ? "Protein-Rich profile" : "Moderate protein profile"}). Including eggs, lentils (daal), dairy, or chicken helps meet daily protein needs.`;
  }

  // R51: Budget / Affordability Query
  if (q.includes("budget") || q.includes("cheap") || q.includes("low cost") || q.includes("afford") || q.includes("rs")) {
    if (Array.isArray(firedRules)) {
      firedRules.push("R51 [Query Rule - Budget/Cost]: Answered budget tier guidance and cost-effective staples.");
    }
    return `Active Budget Tier: ${budgetObj.label}. ${budgetObj.advice} Focus on whole wheat roti, lentils (daal), eggs, and seasonal vegetables for best nutrition per rupee.`;
  }

  // R52: Age / Weight / BMI Query
  if (q.includes("weight") || q.includes("age") || q.includes("bmi") || q.includes("kg")) {
    if (Array.isArray(firedRules)) {
      firedRules.push("R52 [Query Rule - Age/Weight]: Explained age and weight calorie adjustments.");
    }
    return `Your calorie target (${math.calories} kcal/day) is personalized for Age ${math.safeAge} yrs (${math.ageAdj >= 0 ? "+" : ""}${math.ageAdj} kcal) and Weight ${math.safeWeight} kg (${math.weightAdj >= 0 ? "+" : ""}${math.weightAdj} kcal).`;
  }

  // R53: Dinner / Evening Meal Query
  if (q.includes("dinner") || q.includes("night") || q.includes("roti") || q.includes("rice")) {
    if (Array.isArray(firedRules)) {
      firedRules.push("R53 [Query Rule - Dinner/Evening]: Provided evening/dinner recommendation.");
    }
    return `Suggested Dinner: ${goalRule.dinner} Keep evening portions balanced and avoid heavy fried foods late at night.`;
  }

  // R54: Calories / Weekly / Macronutrients Query
  if (q.includes("calorie") || q.includes("kcal") || q.includes("carb") || q.includes("fat") || q.includes("week")) {
    if (Array.isArray(firedRules)) {
      firedRules.push("R54 [Query Rule - Calories/Macros]: Provided daily/weekly calorie and 4/4/9 macro breakdown.");
    }
    return `Your daily estimate is ${math.calories} kcal (${math.weeklyCalories} kcal/week) with ${math.carbsGrams}g Carbs, ${math.proteinGrams}g Protein, and ${math.fatGrams}g Fats using standard 4/4/9 kcal/g factors.`;
  }

  // R55: General Custom Dietary Query
  if (Array.isArray(firedRules)) {
    firedRules.push("R55 [Query Rule - General Goal Summary]: Provided goal, budget, and calorie summary for custom query.");
  }
  return `Based on your ${facts.goal.replace("_", " ")} goal, ${budgetObj.label} budget, and profile (${math.safeAge} yrs, ${math.safeWeight} kg), aim for ${math.calories} kcal/day with ${math.proteinGrams}g protein using your selected available items.`;
}

function runDietaryInference(facts, kb) {
  const firedRules = [];
  const redFlags = Array.isArray(facts.redFlags) ? facts.redFlags : [];

  // R01 - R04: Clinical Red-Flag Safety Guardrails
  if (redFlags.some((f) => f.toLowerCase().includes("kidney"))) {
    firedRules.push("R01 [Safety - Kidney]: Severe Kidney Disease/Dialysis selected -> Refuse automated diet plan & refer to doctor.");
  }
  if (redFlags.some((f) => f.toLowerCase().includes("diabetes") || f.toLowerCase().includes("sugar"))) {
    firedRules.push("R02 [Safety - Diabetes/Glycemic]: Uncontrolled Diabetes/Low Blood Sugar selected -> Refuse automated diet plan & refer to doctor.");
  }
  if (redFlags.some((f) => f.toLowerCase().includes("chest") || f.toLowerCase().includes("faint") || f.toLowerCase().includes("acute"))) {
    firedRules.push("R03 [Safety - Acute/Cardiac]: Chest Pain/Fainting/Acute Illness selected -> Refuse automated diet plan & seek urgent medical care.");
  }
  if (redFlags.some((f) => f.toLowerCase().includes("pregnancy") || f.toLowerCase().includes("eating"))) {
    firedRules.push("R04 [Safety - High-Risk/Eating]: High-Risk Pregnancy/Eating Disorder selected -> Refuse automated diet plan & refer to specialist.");
  }

  if (redFlags.length > 0) {
    return {
      status: "refused",
      redFlags,
      firedRules
    };
  }

  // R05: Domain Boundary Check
  firedRules.push("R05 [Domain Check]: No critical red-flag selected -> Safe to evaluate preventive/wellness dietary rules.");

  // R06 - R10: Age Bracket Rules
  const safeAge = Math.max(10, Math.min(100, Number(facts.age) || 22));
  if (safeAge < 13) {
    firedRules.push("R06 [Age < 13]: Child age tier -> Protect growth calories and avoid restrictive dieting.");
  } else if (safeAge < 18) {
    firedRules.push("R07 [Age 13–17]: Adolescent growth tier -> Avoid harsh calorie deficit.");
  } else if (safeAge <= 35) {
    firedRules.push("R08 [Age 18–35]: Young adult metabolic baseline rule applied.");
  } else if (safeAge <= 54) {
    firedRules.push("R09 [Age 36–54]: Mid-adult maintenance metabolic rule applied.");
  } else {
    firedRules.push("R10 [Age 55+]: Older adult rule -> Gentle calorie adjustment (-100 kcal) & protein attention.");
  }

  // R11 - R16: Weight Bracket Rules
  const safeWeight = Math.max(25, Math.min(250, Number(facts.weight) || 60));
  if (safeWeight < 45) {
    firedRules.push("R11 [Weight < 45 kg]: Low body-mass profile -> Support nutrient-dense intake.");
  } else if (safeWeight < 55) {
    firedRules.push("R12 [Weight 45–54 kg]: Below-60kg baseline weight profile -> Negative weight delta applied.");
  } else if (safeWeight <= 65) {
    firedRules.push("R13 [Weight 55–65 kg]: Reference ~60 kg weight baseline rule applied.");
  } else if (safeWeight <= 80) {
    firedRules.push("R14 [Weight 66–80 kg]: Above-baseline weight profile -> Positive calorie scaling applied.");
  } else if (safeWeight <= 100) {
    firedRules.push("R15 [Weight 81–100 kg]: Higher body-mass calorie scaling rule applied.");
  } else {
    firedRules.push("R16 [Weight > 100 kg]: High body-mass profile -> Capped safe calorie scaling applied.");
  }

  // R17 - R20: Budget Tier & Cost-Efficiency Rules
  const budgetKey = facts.budget || "medium";
  const budgetObj = kb.budgets[budgetKey] || kb.budgets.medium;
  if (budgetKey === "low") {
    firedRules.push(`R17 [Budget = Low]: ${budgetObj.advice} [Active Budget: ${budgetObj.label}, Calorie Adj: ${budgetObj.calorieAdj} kcal].`);
  } else if (budgetKey === "medium") {
    firedRules.push(`R18 [Budget = Moderate]: ${budgetObj.advice} [Active Budget: ${budgetObj.label}, Calorie Adj: ${budgetObj.calorieAdj >= 0 ? "+" : ""}${budgetObj.calorieAdj} kcal].`);
  } else {
    firedRules.push(`R19 [Budget = Flexible]: ${budgetObj.advice} [Active Budget: ${budgetObj.label}, Calorie Adj: +${budgetObj.calorieAdj} kcal].`);
  }
  firedRules.push("R20 [Cost-Efficiency Rule]: Prioritizing cost-effective household staples and seasonal food items.");

  // R21 - R32: Ingredient & Custom Item Rules
  const selectedIds = Array.isArray(facts.ingredients) ? facts.ingredients : [];
  const selectedLabels = selectedIds.map((id) => {
    const found = kb.ingredients.find((item) => item.id === id);
    return found ? found.label : id;
  });
  const customItems = (facts.customItems || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (selectedIds.includes("eggs")) firedRules.push("R21 [Ingredient - Eggs]: Eggs available -> High-bioavailability protein & choline source.");
  if (selectedIds.includes("lentils")) firedRules.push("R22 [Ingredient - Lentils/Daal]: Daal/lentils available -> Plant protein & soluble fiber source.");
  if (selectedIds.includes("wheat")) firedRules.push("R23 [Ingredient - Whole Wheat/Roti]: Whole wheat available -> Complex carbohydrate & staple energy.");
  if (selectedIds.includes("dairy")) firedRules.push("R24 [Ingredient - Dairy]: Milk/yogurt available -> Calcium & protein support.");
  if (selectedIds.includes("veggies")) firedRules.push("R25 [Ingredient - Vegetables]: Seasonal sabzi available -> Micronutrients & fiber.");
  if (selectedIds.includes("chicken")) firedRules.push("R26 [Ingredient - Chicken/Lean Meat]: Lean meat/chicken available -> Complete protein option.");
  if (selectedIds.includes("rice")) firedRules.push("R27 [Ingredient - Rice]: Rice available -> Carbohydrate energy staple.");
  if (selectedIds.includes("fruit")) firedRules.push("R28 [Ingredient - Fruit]: Seasonal fruit available -> Vitamins & healthy snack option.");
  if (customItems.length > 0) firedRules.push(`R29 [Custom Ingredients]: Added user items (${customItems.join(", ")}) to working memory.`);

  const proteinIds = ["eggs", "lentils", "dairy", "chicken"];
  const hasProtein = selectedIds.some((id) => proteinIds.includes(id)) || customItems.length > 0;
  if (hasProtein) firedRules.push("R30 [Protein Availability]: Protein source present -> +4g protein bonus eligible.");
  if (selectedIds.includes("wheat") && selectedIds.includes("veggies")) {
    firedRules.push("R31 [Staple + Fiber Pair]: Wheat + vegetables combined for balanced satiety.");
  }

  const allAvailable = [...selectedLabels, ...customItems];
  const availableText = allAvailable.length > 0 ? allAvailable.join(", ") : "Standard household staples";
  if (allAvailable.length === 0) {
    firedRules.push("R32 [Fallback Staples]: No item checked -> Defaulting to standard household staples.");
  }

  // R33 - R44: Dietary Goal & Meal Rules
  const goalKey = facts.goal || "balanced";
  const goalRule = kb.goals[goalKey] || kb.goals.balanced;
  if (goalKey === "balanced") {
    firedRules.push(`R33 [Goal = ${goalRule.name}]: Macro split (${Math.round(goalRule.carbsRatio * 100)}% Carbs, ${Math.round(goalRule.proteinRatio * 100)}% Protein, ${Math.round(goalRule.fatRatio * 100)}% Fats).`);
    firedRules.push(`R34 [Balanced Breakfast]: ${goalRule.breakfast}`);
    firedRules.push(`R35 [Balanced Lunch & Dinner]: Balanced grain, protein, and vegetable portions.`);
    firedRules.push(`R36 [Balanced Snack]: ${goalRule.snack}`);
  } else if (goalKey === "weight_loss") {
    firedRules.push(`R37 [Goal = ${goalRule.name}]: Macro split (${Math.round(goalRule.carbsRatio * 100)}% Carbs, ${Math.round(goalRule.proteinRatio * 100)}% Protein, ${Math.round(goalRule.fatRatio * 100)}% Fats).`);
    firedRules.push(`R38 [Weight Loss Breakfast]: ${goalRule.breakfast}`);
    firedRules.push(`R39 [Weight Loss Lunch & Dinner]: Controlled portions & low-oil vegetable focus.`);
    firedRules.push(`R40 [Weight Loss Snack]: ${goalRule.snack}`);
  } else {
    firedRules.push(`R41 [Goal = ${goalRule.name}]: Macro split (${Math.round(goalRule.carbsRatio * 100)}% Carbs, ${Math.round(goalRule.proteinRatio * 100)}% Protein, ${Math.round(goalRule.fatRatio * 100)}% Fats).`);
    firedRules.push(`R42 [Weight Gain Breakfast]: ${goalRule.breakfast}`);
    firedRules.push(`R43 [Weight Gain Lunch & Dinner]: Higher calorie-dense grain & protein portions.`);
    firedRules.push(`R44 [Weight Gain Snack]: ${goalRule.snack}`);
  }

  // R45 - R49: Nutrition Math, Macro Rules & 7-Day Plan Rule
  const math = calculateNutritionMath(
    goalKey,
    budgetKey,
    selectedIds,
    customItems,
    kb,
    facts.age,
    facts.weight
  );

  firedRules.push(`R45 [Carbs Math - 4 kcal/g]: Estimated ${math.carbsGrams}g carbohydrates/day.`);
  firedRules.push(`R46 [Protein Math - 4 kcal/g]: Estimated ${math.proteinGrams}g protein/day.`);
  firedRules.push(`R47 [Fat Math - 9 kcal/g]: Estimated ${math.fatGrams}g fats/day.`);
  firedRules.push(
    math.isProteinRich
      ? `R48 [Protein Threshold]: Protein (${math.proteinGrams}g) meets Protein-Rich profile threshold.`
      : `R48 [Protein Threshold]: Protein (${math.proteinGrams}g) set to Moderate/Balanced profile.`
  );

  const weeklyPlan = buildWeeklyPlan(goalRule, availableText);
  firedRules.push(
    `R49 [Weekly 7-Day Plan]: Generated 7-day plan (Day 1–Day 7) with available items (${availableText}) and weekly target ${math.weeklyCalories} kcal/week.`
  );

  // R50 - R55: Optional User Query Rules
  const queryAnswer = answerUserQuery(facts.query, facts, math, kb, firedRules);

  return {
    status: "approved",
    planType: facts.planType || "weekly",
    goalName: goalRule.name,
    meals: {
      breakfast: `${goalRule.breakfast} [Available: ${availableText}]`,
      lunch: `${goalRule.lunch} [Available: ${availableText}]`,
      dinner: `${goalRule.dinner} [Available: ${availableText}]`,
      snack: `${goalRule.snack} [Available: ${availableText}]`
    },
    weeklyPlan,
    math,
    query: (facts.query || "").trim(),
    queryAnswer,
    firedRules
  };
}