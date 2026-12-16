"""Charts of the field survey (859 mothers, October 2026) for section 3.1. Numbers copied from the survey report tables 5 and 6."""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

OUT = os.path.join(os.path.dirname(__file__), "..", "diagrams", "png")
plt.rcParams.update({"font.family": "Liberation Sans", "font.size": 11})
INK, BLUE, SUN = "#1B2140", "#3557C9", "#F5B82E"

def bars(name, title, labels, values, color, xlabel):
    fig, ax = plt.subplots(figsize=(8.2, 0.42 * len(labels) + 1.2), dpi=200)
    y = range(len(labels))[::-1]
    ax.barh(list(y), values, color=color, height=0.62)
    ax.set_yticks(list(y), labels, color=INK)
    for yy, v in zip(y, values):
        ax.text(v + 0.8, yy, f"{v:.1f}%", va="center", color=INK, fontsize=10)
    ax.set_xlim(0, 100); ax.set_xlabel(xlabel, color=INK)
    ax.set_title(title, color=INK, fontsize=12, loc="left", fontweight="bold")
    for s in ("top", "right"): ax.spines[s].set_visible(False)
    ax.tick_params(axis="y", length=0)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, name), facecolor="white"); plt.close(fig)

bars("Figure_3.02_survey_challenges.png", "Challenges faced by mothers (n = 854, several answers allowed)",
     ["Knowing how to train the child at home", "Finding time and keeping up the training", "Cost of sessions and programs",
      "Choosing activities suited to age and abilities", "The child's cooperation and persistence", "Identifying skills that need development",
      "Getting guidance and support from specialists", "Knowing the child's level and needs", "Monitoring development and measuring progress",
      "Suitable and varied activities and tools", "Availability of suitable services"],
     [60.4, 51.4, 51.3, 49.2, 48.1, 47.9, 46.6, 44.0, 41.8, 39.0, 26.0], BLUE, "Mothers reporting the challenge (%)")

bars("Figure_3.01_survey_features.png", "Desired app features (n = 602, agree or strongly agree)",
     ["Periodic reports shareable with the specialist", "Mastered skills versus skills needing training", "Graded home activities suited to the child's level",
      "Level across domains and progress tracking", "Individual plan from the assessment results", "Initial assessment across developmental domains"],
     [87.0, 87.7, 87.5, 87.4, 85.7, 84.9], SUN, "Mothers who agree (%)")
print("ok")
