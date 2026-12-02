package com.basmat.erp.dto.construction;

import com.basmat.erp.Entity.ConstructionSite;

import java.util.List;

public record ConstructionSitesSaveRequest(List<ConstructionSite> projects) {}
