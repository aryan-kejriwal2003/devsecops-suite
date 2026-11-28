from .models import Build
from .policy import evaluate, is_waived
from .schemas import BuildOut


def build_out(b: Build) -> BuildOut:
    """ORM Build -> API model, with policy reasons and effective (non-expired) waived flags."""
    out = BuildOut.model_validate(b)
    out.reasons = evaluate(b.findings).reasons
    for f_out, f in zip(out.findings, b.findings):
        f_out.waived = is_waived(f)
    return out
