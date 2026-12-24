def missing: (.licenses // []) | . == [] or . == [{expression: "UNKNOWN"}];
def id: "\(.name)@\(.version)";
(($recorded | keys) - [.components[]? | select(missing) | id]) as $stale
| if $stale != [] then
    "licenses that are recorded and not needed: \($stale | join(", "))\n" | halt_error(1)
  else
    (.components[]? | select(missing and $recorded[id] != null)) |= (.licenses = [{expression: $recorded[id]}])
  end
