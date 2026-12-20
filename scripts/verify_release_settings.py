"""Read-only settings verification for the BLAQUE BAUX Pages handoff. Fail closed."""
from datetime import datetime, timezone
import argparse
import json
import subprocess
import sys

REPO = 'blaquebaux/site'
RULESET = 'BLAQUE BAUX reviewed main'
APP = 15368


def get(path):
    return json.loads(subprocess.check_output(
        ['gh', 'api', '--method', 'GET', f'repos/{REPO}/{path}'], stderr=subprocess.PIPE))


def audit(read=get, *, owner_review=None):
    errors = []

    def load(path, default=None):
        try:
            return read(path)
        except (subprocess.CalledProcessError, OSError, ValueError, KeyError):
            errors.append(path)
            return default if default is not None else {}

    page = load('pages')
    main = load('branches/main')
    env = load('environments/github-pages')
    policies = load('environments/github-pages/deployment-branch-policies?per_page=100')
    rules = load('rules/branches/main', [])
    available = load('rulesets?per_page=100', [])
    matched = [r for r in available if r.get('name') == RULESET and r.get('enforcement') == 'active']
    rule = load(f"rulesets/{matched[0]['id']}") if len(matched) == 1 else {}
    actors = rule.get('bypass_actors')
    relevant = [r for r in rules if r.get('ruleset_id') == rule.get('id') and rule.get('id')]
    check = any(r.get('type') == 'required_status_checks'
                and r['parameters'].get('strict_required_status_checks_policy') is True
                and any(c.get('context') == 'quality-gate' and c.get('integration_id') == APP
                        for c in r['parameters'].get('required_status_checks', [])) for r in relevant)
    reviews = any(r.get('type') == 'pull_request' and r['parameters'].get('required_approving_review_count', 0) >= 1
                  and r['parameters'].get('dismiss_stale_reviews_on_push') is True
                  and r['parameters'].get('required_review_thread_resolution') is True for r in relevant)
    protections = env.get('protection_rules', [])
    required = [p for p in protections if p.get('type') == 'required_reviewers']
    reviewers = [v.get('reviewer', {}).get('login') or v.get('reviewer', {}).get('slug')
                 for item in required for v in item.get('reviewers', [])]
    limits = env.get('deployment_branch_policy') or {}
    branches = [(b.get('name'), b.get('type')) for b in policies.get('branch_policies', [])]
    checks = {
        'Pages source is GitHub Actions': page.get('build_type') == 'workflow',
        'Custom domain is unchanged': page.get('cname') == 'www.blaquebaux.com',
        'Main protected by active reviewed ruleset without bypass':
            main.get('protected') is True and rule.get('enforcement') == 'active' and actors == [],
        'Strict GitHub Actions quality-gate on main': check,
        'Pull request approval and resolved reviews': reviews,
        'Only the main branch can deploy':
            limits.get('custom_branch_policies') is True and limits.get('protected_branches') is False
            and policies.get('total_count') == 1 and branches == [('main', 'branch')],
        'Deployment reviewers configured': bool(reviewers) and all(reviewers),
        'Self approval blocked': bool(required) and all(p.get('prevent_self_review') is True for p in required),
        'Administrator bypass disabled': env.get('can_admins_bypass') is False,
    }
    if owner_review is not None:
        # Explicit, separate checks. Do not report a two-person approval.
        del checks['Pull request approval and resolved reviews']
        del checks['Self approval blocked']
        checks.update({
            'PR required with resolved conversations and zero extra approvals': any(
                r.get('type') == 'pull_request'
                and r['parameters'].get('required_approving_review_count') == 0
                and r['parameters'].get('required_review_thread_resolution') is True
                and r['parameters'].get('require_last_push_approval') is False
                for r in relevant),
            'Only the named owner can approve the deployment':
                len(required) == 1 and reviewers == [owner_review]
                and required[0].get('prevent_self_review') is False
                and required[0]['reviewers'][0].get('type') == 'User',
            'Deletion and force pushes blocked': {'deletion', 'non_fast_forward'} <= {r['type'] for r in relevant},
            'HTTPS enforced for verified domain': page.get('https_enforced') is True
                and page.get('protected_domain_state') == 'verified',
        })
    return dict(repository=REPO, policy='single-owner' if owner_review else 'two-person', observed_utc=datetime.now(timezone.utc).isoformat(),
                main=main.get('commit', {}).get('sha'), page_mode=page.get('build_type'),
                page_source=page.get('source'), domain=page.get('cname'), https_enforced=page.get('https_enforced'),
                branch_protected=main.get('protected'), applicable_rules=[r['type'] for r in rules],
                bypass_actors_visible=actors is not None, administrators_can_bypass=env.get('can_admins_bypass'),
                deployment_branches=branches, deployment_reviewers=reviewers, unreadable=errors,
                checks=checks, verified=not errors and all(checks.values()))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--owner-review', metavar='LOGIN', help='Audit the single-owner policy separately')
    result = audit(owner_review=parser.parse_args().owner_review)
    print(json.dumps(result, indent=2))
    sys.exit(0 if result['verified'] else 1)
