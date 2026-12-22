Feature: HUD, map and pack overlays
  As a player
  I want a keyboard-first HUD with party status, compass, map and pack
  So that I can read my situation and manage items without leaving the view

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded
    And I am at the Saltwatch start facing east

  Scenario: The HUD keeps party, compass and commands visible
    Then the HUD shows the area "Saltwatch"
    And the party strip shows "Wayfarer" with 100 of 100 health
    And the command rail offers Interact, Attack, Ranged, First Aid, Map and Pack
    And the compass reads "E"

  Scenario: The active party slot shows the member's AI-generated portrait
    Then the party strip shows "Wayfarer" with 100 of 100 health
    And the active party slot has a portrait image

  Scenario: Opening the map pauses movement and shows discovered ground
    When I press "m"
    Then the map overlay is open
    And the map shows my discovered tile
    When I hold "w" for 400 milliseconds
    Then my position is still at the Saltwatch start
    When I press "Escape"
    Then no overlay is open

  Scenario: The pack overlay starts empty and lists collected items
    When I press "i"
    Then the pack overlay is open and says the pack is empty
    When I press "Escape"
    And I walk to the Saltglass shard and interact
    And I press "i"
    Then the pack overlay lists "Saltglass"
