def expression: test("^[(]*[A-Za-z0-9.+-]+[)]*( (AND|OR|WITH) [(]*[A-Za-z0-9.+-]+[)]*)*$");
def missing:
  (.licenses // [])
  | . == [] or any(.[]; (.expression // .license.id // "UNKNOWN") | . == "UNKNOWN" or (expression | not));
def id: "\(.name)@\(.version)";
(($recorded | keys) - [.components[]? | select(missing) | id]) as $stale
| if $stale != [] then
    "licenses that are recorded and not needed: \($stale | join(", "))\n" | halt_error(1)
  else
    (.components[]? | select(missing and $recorded[id] != null)) |= (.licenses = [{expression: $recorded[id]}])
  end
