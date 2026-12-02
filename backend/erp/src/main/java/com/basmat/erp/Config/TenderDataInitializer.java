package com.basmat.erp.Config;

import com.basmat.erp.Entity.TenderRecord;
import com.basmat.erp.Repository.TenderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Configuration
@RequiredArgsConstructor
public class TenderDataInitializer {

    private final TenderRepository tenderRepository;

    @Bean
    CommandLineRunner seedDemoTenders() {
        return args -> {
            if (tenderRepository.count() != 0) {
                return;
            }

            Instant now = Instant.now();
            List<TenderSeed> seeds = List.of(
                    new TenderSeed("TND-2026-002", "Infrastructure & Utility Network for NEOM Spine Connector", "NEOM Company", "Infrastructure", "Won", 125_000_000, 2_500_000, 24),
                    new TenderSeed("TND-2026-003", "Ministry of Housing - 150 Precast Residential Units", "National Housing Company (NHC)", "Manufacturing", "Submitted", 82_000_000, 1_640_000, 28),
                    new TenderSeed("TND-2026-006", "Qiddiya Coastal Theme Park Foundation Work", "Qiddiya Investment Company", "Infrastructure", "Lost", 64_000_000, 1_280_000, 36),
                    new TenderSeed("TND-2026-001", "King Salman Park Foundation & Excavation - Phase 3", "King Salman Park Foundation", "Construction", "In Progress", 45_000_000, 900_000, 29),
                    new TenderSeed("TND-2026-004", "Riyadh Metro Line 2 Extension Concrete Supply", "Royal Commission for Riyadh City", "Manufacturing", "Under Review", 35_000_000, 700_000, 22),
                    new TenderSeed("TND-2026-005", "Al-Khobar Waterfront Boardwalk & Pier Construction", "Eastern Province Municipality", "Construction", "Draft", 18_500_000, 370_000, 7),
                    new TenderSeed("TND-2025-045", "Riyadh Metro Construction - Phase 1", "Royal Commission for Riyadh City (RCRC)", "Construction", "Won", 15_000_000, 300_000, 31),
                    new TenderSeed("TND-2025-011", "IT Infrastructure Tender", "Ministry of Housing", "Infrastructure", "Draft", 500_000, 10_000, 20),
                    new TenderSeed("TND-2026-007", "Regional Water Pipeline Upgrade", "National Water Company", "Infrastructure", "Clarification", 1_600_000, 32_000, 18),
                    new TenderSeed("TND-2026-008", "Industrial Access Road Improvements", "Royal Commission for Jubail & Yanbu", "Infrastructure", "Under Review", 10_000_000, 200_000, 12),
                    new TenderSeed("TND-2026-009", "Municipal Facility Rehabilitation", "Riyadh Region Municipality", "Construction", "Draft", 3_700_000, 74_000, 14),
                    new TenderSeed("TND-2025-018", "Industrial Warehouse Expansion", "SABIC Industrial Company", "Manufacturing", "Lost", 5_000_000, 100_000, 26)
            );

            tenderRepository.saveAll(seeds.stream().map(seed -> TenderRecord.builder()
                    .reference(seed.reference())
                    .title(seed.title())
                    .clientAuthority(seed.client())
                    .sector(seed.sector())
                    .status(seed.status())
                    .currency("SAR")
                    .tenderValue(BigDecimal.valueOf(seed.value()))
                    .bidBond(BigDecimal.valueOf(seed.bond()))
                    .currentStage(stageForStatus(seed.status()))
                    .workspaceJson("{}")
                    .createdAt(now)
                    .updatedAt(now)
                    .build()).toList());
        };
    }

    private int stageForStatus(String status) {
        return switch (status) {
            case "Draft" -> 1;
            case "Under Review" -> 2;
            case "Clarification" -> 18;
            case "Submitted" -> 17;
            case "Won", "Lost" -> 19;
            default -> 10;
        };
    }

    private record TenderSeed(String reference, String title, String client, String sector,
                              String status, long value, long bond, int days) {}
}